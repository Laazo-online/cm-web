import {
  validFriendsList,
  validFriendAck,
  requestExpired,
  type FriendsList,
  type FriendMessage,
  type FriendAction,
} from "./friendsContracts";
type Timer = ReturnType<typeof setTimeout>;
export interface FriendsActionState {
  kind: "idle" | "pending" | "saved" | "failed" | "uncertain" | "changed";
  id?: string;
  operation?: FriendAction;
  message?: string;
}
export interface FriendsBoardState {
  data: FriendsList | null;
  loading: boolean;
  error: string | null;
  verified: boolean;
  restricted: boolean;
  action: FriendsActionState;
  retryAllowed: boolean;
}
interface Dependencies {
  read: () => Promise<unknown>;
  write: (
    id: string,
    kind: FriendAction,
    reason?: string,
    details?: string,
  ) => Promise<unknown>;
  now?: () => number;
  schedule?: (fn: () => void, delay: number) => Timer;
  cancel?: (timer: Timer) => void;
  remember?: (data: FriendsList) => void;
  forget?: () => void;
}
const initialFriendsBoard: FriendsBoardState = {
  data: null,
  loading: false,
  error: null,
  verified: false,
  restricted: false,
  action: { kind: "idle" },
  retryAllowed: false,
};
export class FriendsBoardOwner {
  private state = initialFriendsBoard;
  private listeners = new Set<() => void>();
  private current = () => false;
  private lifetime = 0;
  private revision = 0;
  private flight: Promise<void> | null = null;
  private again = false;
  private explicitQueued = false;
  private expiry?: Timer;
  private now: () => number;
  private schedule: NonNullable<Dependencies["schedule"]>;
  private cancel: NonNullable<Dependencies["cancel"]>;
  constructor(
    private subject: string,
    private deps: Dependencies,
    cached?: FriendsList,
  ) {
    this.now = deps.now ?? (() => Date.now());
    this.schedule = deps.schedule ?? ((fn, delay) => setTimeout(fn, delay));
    this.cancel = deps.cancel ?? ((timer) => clearTimeout(timer));
    if (cached) this.state = { ...this.state, data: this.prepare(cached) };
  }
  snapshot = () => this.state;
  serverSnapshot = () => initialFriendsBoard;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(patch: Partial<FriendsBoardState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }
  private capture() {
    const life = this.lifetime;
    return () => life === this.lifetime && this.current();
  }
  start(current: () => boolean) {
    const life = ++this.lifetime;
    this.current = current;
    this.update({
      verified: false,
      data: this.state.data && this.prepare(this.state.data),
    });
    this.scheduleExpiry();
    return () => {
      if (this.lifetime !== life) return;
      ++this.lifetime;
      this.current = () => false;
      this.flight = null;
      this.again = false;
      this.explicitQueued = false;
      if (this.expiry) this.cancel(this.expiry);
      this.expiry = undefined;
      this.update({
        loading: false,
        verified: false,
        ...(this.state.action.kind === "pending"
          ? {
              action: {
                ...this.state.action,
                kind: "uncertain" as const,
                message:
                  "The action could not be confirmed. Refresh before retrying.",
              },
              retryAllowed: false,
            }
          : {}),
      });
    };
  }
  private actionable(data: FriendsList, id: string, kind: FriendAction) {
    const request = data.pendingRequests.find(
      (r) => r.id === id && !requestExpired(r, this.now()),
    );
    const friendship = data.matches.some((m) => m.id === id);
    return kind === "accept" || kind === "reject"
      ? !!request
      : kind === "unmatch"
        ? friendship
        : !!request || friendship;
  }
  private prepare(data: FriendsList): FriendsList {
    const pendingRequests = data.pendingRequests
      .filter((r) => !requestExpired(r, this.now()))
      .sort(
        (a, b) =>
          Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
          a.id.localeCompare(b.id),
      );
    const matches = [...data.matches].sort(
      (a, b) =>
        Date.parse(b.lastMessageAt ?? b.createdAt) -
          Date.parse(a.lastMessageAt ?? a.createdAt) ||
        a.id.localeCompare(b.id),
    );
    return { ...data, pendingRequests, matches };
  }
  receiveMessage(message: FriendMessage) {
    const current = this.state.data;
    if (!this.current() || !current || this.state.restricted) return;
    const match = current.matches.find((row) => row.id === message.friendMatchId);
    if (!match || (match.latestMessage &&
      Date.parse(match.latestMessage.createdAt) > Date.parse(message.createdAt))) return;
    const { senderUserId, content, createdAt } = message;
    const updated = { ...match, latestMessage: { senderUserId, content, createdAt }, lastMessageAt: createdAt };
    const data = this.prepare({ ...current, matches: current.matches.map(row => row === match ? updated : row) });
    this.update({ data });
    if (this.state.verified && !this.state.loading &&
      this.state.action.kind !== "pending" && this.state.action.kind !== "uncertain") this.deps.remember?.(data);
  }
  private scheduleExpiry() {
    if (this.expiry) this.cancel(this.expiry);
    this.expiry = undefined;
    if (!this.state.data?.pendingRequests.length) return;
    const at = Math.min(
      ...this.state.data.pendingRequests.map(
        (r) => Date.parse(r.createdAt) + 48 * 3600000,
      ),
    );
    const alive = this.capture();
    this.expiry = this.schedule(
      () => {
        if (!alive()) return;
        this.expiry = undefined;
        if (this.state.data)
          this.update({ data: this.prepare(this.state.data) });
        this.invalidate();
      },
      Math.max(1, Math.min(at - this.now(), 2147483647)),
    );
  }
  refresh = (explicit = true): Promise<void> => {
    if (!this.current()) return Promise.resolve();
    this.explicitQueued ||= explicit;
    if (this.flight) {
      this.again = true;
      return this.flight;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.again = false;
        const revision = this.revision,
          deliberate = this.explicitQueued;
        this.explicitQueued = false;
        this.update({ loading: true });
        try {
          const value = await this.deps.read();
          if (!alive()) return;
          if (revision !== this.revision) {
            this.again = true;
            this.explicitQueued ||= deliberate;
            continue;
          }
          if (!validFriendsList(value, this.subject))
            throw Error("Could not verify Friends data. Please refresh.");
          const previous = new Map(this.state.data?.matches.map(row => [row.id, row.latestMessage]));
          const matches = value.matches.map(row => {
            const latest = previous.get(row.id);
            if (latest && (!row.latestMessage || Date.parse(latest.createdAt) > Date.parse(row.latestMessage.createdAt))) {
              return { ...row, latestMessage: latest, lastMessageAt: latest.createdAt };
            }
            return row;
          });
          const data = this.prepare({ ...value, matches });
          let action = this.state.action,
            retryAllowed = this.state.retryAllowed;
          if (
            action.kind === "uncertain" &&
            deliberate &&
            action.id &&
            action.operation
          ) {
            retryAllowed = this.actionable(data, action.id, action.operation);
            if (!retryAllowed)
              action = {
                ...action,
                kind: "changed",
                message:
                  "This item has changed or is no longer available. The previous action was not confirmed.",
              };
          }
          this.update({
            data,
            error: null,
            verified: true,
            restricted: false,
            action,
            retryAllowed,
          });
          if (action.kind !== "pending" && action.kind !== "uncertain")
            this.deps.remember?.(data);
          this.scheduleExpiry();
        } catch (error) {
          if (alive()) {
            if (revision !== this.revision) {
              this.again = true;
              this.explicitQueued ||= deliberate;
              continue;
            }
            const status = (error as { status?: number })?.status,
              restricted = [401, 403, 409].includes(status ?? 0);
            if (restricted) this.deps.forget?.();
            this.update({
              error:
                error instanceof Error
                  ? error.message
                  : "Could not refresh Friends.",
              verified: false,
              retryAllowed: false,
              restricted,
              ...(restricted ? { data: null } : {}),
            });
          }
        }
      } while (alive() && this.again);
    };
    this.flight = run().finally(() => {
      if (alive()) {
        this.flight = null;
        this.update({ loading: false });
      }
    });
    return this.flight;
  };
  invalidate = () => {
    if (!this.current()) return;
    this.deps.forget?.();
    ++this.revision;
    void this.refresh(false);
  };
  remove = (id: string) => {
    if (!this.current()) return;
    const data = this.state.data;
    if (data) {
      this.update({
        data: {
          ...data,
          matches: data.matches.filter((row) => row.id !== id),
          pendingRequests: data.pendingRequests.filter((row) => row.id !== id),
        },
      });
    }
    this.invalidate();
  };
  revoke = () => {
    if (!this.current()) return;
    this.deps.forget?.();
    ++this.revision;
    this.update({data:null,verified:false,restricted:true,error:'Your Friends data is unavailable. Refresh to verify your account.',retryAllowed:false});
  };
  act = async (
    id: string,
    operation: FriendAction,
    reason?: string,
    details?: string,
  ) => {
    if (
      !this.current() ||
      !this.state.verified ||
      !this.state.data ||
      this.state.action.kind === "pending"
    )
      return;
    if (
      this.state.action.kind === "uncertain" &&
      (!this.state.retryAllowed ||
        this.state.action.id !== id ||
        this.state.action.operation !== operation)
    )
      return;
    if (!this.actionable(this.state.data, id, operation)) {
      this.update({
        action: {
          kind: "changed",
          id,
          operation,
          message:
            "This item has expired or changed. Refresh Friends to continue.",
        },
        retryAllowed: false,
      });
      this.invalidate();
      return;
    }
    const alive = this.capture();
    this.deps.forget?.();
    ++this.revision;
    this.update({
      action: { kind: "pending", id, operation },
      retryAllowed: false,
    });
    try {
      const result = await this.deps.write(id, operation, reason, details);
      if (!alive()) return;
      if (!validFriendAck(operation, id, this.subject, result))
        throw Object.assign(
          Error(
            "The action acknowledgment could not be verified. Refresh before retrying.",
          ),
          { uncertain: true },
        );
      ++this.revision;
      const data = this.state.data;
      if (data)
        this.update({
          data: {
            ...data,
            pendingRequests: data.pendingRequests.filter((r) => r.id !== id),
            matches:
              operation === "accept"
                ? data.matches
                : data.matches.filter((m) => m.id !== id),
          },
        });
      this.update({
        action: {
          kind: "saved",
          id,
          operation,
          message:
            operation === "accept"
              ? "Friend request accepted."
              : operation === "reject"
                ? "Friend request declined."
                : operation === "report"
                  ? "Report submitted."
                  : operation === "block"
                    ? "Person blocked."
                    : "Friendship ended.",
        },
        retryAllowed: false,
      });
      await this.refresh(false);
    } catch (error) {
      if (!alive()) return;
      ++this.revision;
      const status = (error as { status?: number })?.status,
        uncertain =
          (error as { uncertain?: boolean })?.uncertain ??
          !(status && status >= 400 && status < 500);
      this.update({
        action: {
          kind: uncertain ? "uncertain" : "failed",
          id,
          operation,
          message: uncertain
            ? "The action could not be confirmed and may have completed. Refresh Friends before deliberately retrying."
            : status === 409 || status === 404
              ? "This item changed on the server. Refreshing its current state."
              : error instanceof Error
                ? error.message
                : "Could not complete this action.",
        },
        retryAllowed: false,
      });
      if (!uncertain) await this.refresh(false);
    }
  };
}
