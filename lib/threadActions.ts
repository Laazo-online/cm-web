import type { RevealStatus, RevealedPhoto } from "./chatApi";
import {
  actionPayload,
  validRevealStatus,
  validRevealedPhotos,
  type ThreadAction,
} from "./threadActionContracts";
export {
  actionPayload,
  validRevealStatus,
  validRevealedPhotos,
  reportReasons,
  unmatchReasons,
} from "./threadActionContracts";
export type { ThreadAction, ModerationAction } from "./threadActionContracts";
export interface ThreadActionState {
  status: RevealStatus | null;
  statusError: string | null;
  checkingStatus: boolean;
  photos: RevealedPhoto[] | null;
  photoError: string | null;
  loadingPhotos: boolean;
  open: boolean;
  busy: ThreadAction | null;
  uncertain: ThreadAction | null;
  actionError: string | null;
  retryAllowed: boolean;
  checkingMatch: boolean;
  ended: boolean;
}
interface SocketPort {
  volatile: { emit(name: string, payload: unknown): unknown };
  sendBuffer: unknown[];
  connected: boolean;
  on(name: string, fn: (...args: unknown[]) => void): unknown;
  off(name: string, fn: (...args: unknown[]) => void): unknown;
  emit(name: string, payload: unknown): unknown;
}
type Timer = ReturnType<typeof setTimeout>;
interface CachedPhotos {
  photos: RevealedPhoto[];
  expiresAt: number;
}
interface Dependencies {
  photoCache?: {
    read(): CachedPhotos | undefined;
    write(entry: CachedPhotos): void;
    clear(): void;
  };
  readStatus: () => Promise<unknown>;
  readPhotos: () => Promise<unknown>;
  isActive: (current: () => boolean) => Promise<boolean>;
  onEnded: () => void;
  now?: () => number;
  schedule?: (fn: () => void, delay: number) => Timer;
  cancel?: (timer: Timer) => void;
}
const unconfirmed =
  "The action could not be confirmed. It may have completed. No new request will be sent automatically.";
export class ThreadActions {
  private state: ThreadActionState;
  private listeners = new Set<() => void>();
  private socket: SocketPort | null = null;
  private current = () => false;
  private lifetime = 0;
  private canSend = false;
  private statusFlight: Promise<void> | null = null;
  private statusAgain = false;
  private photoFlight: Promise<void> | null = null;
  private photoRevision = 0;
  private photoHealUsed = false;
  private expiry?: Timer;
  private actionTimers = new Set<Timer>();
  private actionRevision = 0;
  private uncertainAt = 0;
  private matchFlight: Promise<void> | null = null;
  private matchAgain = false;
  private matchRetryRequested = false;
  private now: () => number;
  private schedule: NonNullable<Dependencies["schedule"]>;
  private cancel: NonNullable<Dependencies["cancel"]>;
  constructor(
    private matchId: string,
    initial: RevealStatus | null,
    private deps: Dependencies,
  ) {
    this.state = {
      status: validRevealStatus(initial) ? initial : null,
      statusError: null,
      checkingStatus: false,
      photos: null,
      photoError: null,
      loadingPhotos: false,
      open: false,
      busy: null,
      uncertain: null,
      actionError: null,
      retryAllowed: false,
      checkingMatch: false,
      ended: false,
    };
    this.now = deps.now ?? (() => Date.now());
    this.schedule = deps.schedule ?? ((fn, delay) => setTimeout(fn, delay));
    this.cancel = deps.cancel ?? ((timer) => clearTimeout(timer));
  }
  snapshot = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(patch: Partial<ThreadActionState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }
  private capture() {
    const life = this.lifetime;
    return () => life === this.lifetime && this.current() && !this.state.ended;
  }
  private clearActionTimers() {
    for (const timer of this.actionTimers) this.cancel(timer);
    this.actionTimers.clear();
  }
  private settleConsent() {
    if (this.state.busy === "consent" || this.state.uncertain === "consent") {
      this.clearActionTimers();
      this.update({
        busy: null,
        uncertain: null,
        actionError: null,
        retryAllowed: false,
      });
    }
  }
  setCanSend = (ready: boolean) => {
    this.canSend = ready;
  };
  start(socket: SocketPort, current: () => boolean) {
    const life = ++this.lifetime;
    this.socket = socket;
    this.current = current;
    const alive = this.capture();
    const connected = () => {
      if (alive()) {
        void this.refreshStatus();
        void this.checkMatch(false);
      }
    };
    const disconnected = () => {
      if (alive() && this.state.busy) this.markUncertain();
    };
    const scoped = (payload: unknown) =>
      !!payload &&
      typeof payload === "object" &&
      (payload as { matchId?: unknown }).matchId === this.matchId;
    const requested = (payload: unknown) => {
      if (!alive() || !scoped(payload)) return;
      const old = this.state.status ?? {
        selfReady: false,
        otherReady: false,
        revealed: false,
      };
      this.update({ status: { ...old, otherReady: true } });
      void this.refreshStatus();
    };
    const revealed = (payload: unknown) => {
      if (!alive() || !scoped(payload)) return;
      this.update({
        status: { selfReady: true, otherReady: true, revealed: true },
        statusError: null,
      });
      this.settleConsent();
      if (this.state.open) void this.refreshPhotos();
    };
    const ended = (payload: unknown) => {
      if (alive() && scoped(payload)) this.end();
    };
    socket.on("connect", connected);
    socket.on("disconnect", disconnected);
    socket.on("photo:requested", requested);
    socket.on("photo:revealed", revealed);
    socket.on("match:ended", ended);
    // The action protocol has no correlated error/ack. Shared room:error is deliberately not consumed here.
    void Promise.resolve().then(() => {
      if (alive()) connected();
    });
    return () => {
      socket.off("connect", connected);
      socket.off("disconnect", disconnected);
      socket.off("photo:requested", requested);
      socket.off("photo:revealed", revealed);
      socket.off("match:ended", ended);
      if (this.lifetime !== life) return;
      if (this.state.busy) this.markUncertain();
      this.clearActionTimers();
      this.close();
      ++this.lifetime;
      this.current = () => false;
      this.statusFlight = null;
      this.statusAgain = false;
      this.matchFlight = null;
      this.matchAgain = false;
      this.matchRetryRequested = false;
      this.update({ checkingStatus: false, checkingMatch: false });
    };
  }
  refreshStatus = (): Promise<void> => {
    if (!this.current() || this.state.ended) return Promise.resolve();
    if (this.statusFlight) {
      this.statusAgain = true;
      return this.statusFlight;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.statusAgain = false;
        const started = this.now();
        this.update({ checkingStatus: true });
        try {
          const data = await this.deps.readStatus();
          if (!alive()) return;
          if (!validRevealStatus(data))
            throw Error(
              "Could not verify reveal status. Refresh to try again.",
            );
          const old = this.state.status;
          if (
            old &&
            ((old.selfReady && !data.selfReady) ||
              (old.otherReady && !data.otherReady) ||
              (old.revealed && !data.revealed))
          ) {
            const active = await this.deps.isActive(alive);
            if (!alive()) return;
            if (!active) {
              this.end();
              return;
            }
          }
          const latest = this.state.status;
          const next = {
            selfReady: !!latest?.selfReady || data.selfReady,
            otherReady: !!latest?.otherReady || data.otherReady,
            revealed: !!latest?.revealed || data.revealed,
          };
          this.update({ status: next, statusError: null });
          if (next.selfReady) this.settleConsent();
          else if (
            this.state.uncertain === "consent" &&
            started >= this.uncertainAt
          )
            this.update({ retryAllowed: true });
          if (
            this.state.open &&
            next.revealed &&
            !this.state.photos &&
            !this.state.photoError
          )
            void this.refreshPhotos();
        } catch (error) {
          if (alive())
            this.update({
              statusError:
                error instanceof Error
                  ? error.message
                  : "Could not refresh reveal status.",
            });
        }
      } while (alive() && this.statusAgain);
    };
    this.statusFlight = run().finally(() => {
      if (alive()) {
        this.statusFlight = null;
        this.update({ checkingStatus: false });
      }
    });
    return this.statusFlight;
  };
  open = () => {
    if (!this.current() || this.state.ended) return;
    this.photoHealUsed = false;
    this.update({ open: true });
    void this.refreshStatus();
    if (this.state.status?.revealed) void this.refreshPhotos();
  };
  close = () => {
    ++this.photoRevision;
    if (this.expiry) this.cancel(this.expiry);
    this.expiry = undefined;
    this.photoFlight = null;
    this.update({
      open: false,
      photos: null,
      loadingPhotos: false,
      photoError: null,
    });
  };
  refreshPhotos = (manual = false): Promise<void> => {
    if (
      !this.current() ||
      this.state.ended ||
      !this.state.open ||
      !this.state.status?.revealed
    )
      return Promise.resolve();
    if (this.photoFlight) return this.photoFlight;
    if (this.state.photos && !manual) return Promise.resolve();
    if (manual) this.photoHealUsed = false;
    const revision = ++this.photoRevision,
      alive = this.capture(),
      valid = () =>
        alive() && revision === this.photoRevision && this.state.open;
    if (this.expiry) this.cancel(this.expiry);
    this.expiry = undefined;
    const show = (entry: CachedPhotos) => {
      this.update({ photos: entry.photos, photoError: null });
      this.expiry = this.schedule(() => {
        if (!valid()) return;
        this.expiry = undefined;
        this.deps.photoCache?.clear();
        this.update({ photos: null });
        void this.refreshPhotos();
      }, Math.max(0, Math.min(entry.expiresAt - this.now(), 2147483647)));
    };
    if (manual) this.deps.photoCache?.clear();
    const cached = this.deps.photoCache?.read();
    if (cached && cached.expiresAt > this.now()) {
      show(cached);
      return Promise.resolve();
    }
    const requestedAt = this.now();
    this.update({ loadingPhotos: true, photoError: null, photos: null });
    this.photoFlight = (async () => {
      try {
        const data = await this.deps.readPhotos();
        if (!valid()) return;
        if (!validRevealedPhotos(data))
          throw Error(
            "Could not verify revealed photos. Refresh photos to try again.",
          );
        const entry = {
          photos: [...data.photos].sort((a, b) => a.position - b.position),
          expiresAt: requestedAt + data.expiresIn * 1000,
        };
        this.deps.photoCache?.write(entry);
        show(entry);
      } catch (error) {
        if (valid())
          this.update({
            photoError:
              error instanceof Error ? error.message : "Could not load photos.",
          });
      } finally {
        if (valid()) {
          this.photoFlight = null;
          this.update({ loadingPhotos: false });
        }
      }
    })();
    return this.photoFlight;
  };
  imageFailed = (url?: string) => {
    if (
      !this.current() ||
      !this.state.open ||
      this.state.ended ||
      (url && !this.state.photos?.some((photo) => photo.photoUrl === url))
    )
      return;
    if (this.expiry) this.cancel(this.expiry);
    this.expiry = undefined;
    this.update({ photos: null });
    this.deps.photoCache?.clear();
    if (this.photoHealUsed) {
      this.update({
        photoError: "Photo unavailable. Refresh photos to try again.",
      });
      return;
    }
    this.photoHealUsed = true;
    void this.refreshPhotos();
  };
  private markUncertain() {
    if (!this.state.busy) return;
    const kind = this.state.busy;
    this.clearActionTimers();
    this.uncertainAt = this.now();
    this.update({
      busy: null,
      uncertain: kind,
      actionError: unconfirmed,
      retryAllowed: false,
    });
  }
  submit = (kind: ThreadAction, reason?: string, details?: string) => {
    if (!this.current() || this.state.ended || this.state.busy) return false;
    if (
      this.state.uncertain &&
      (this.state.uncertain !== kind || !this.state.retryAllowed)
    )
      return false;
    if (!this.socket?.connected || !this.canSend) {
      this.update({
        actionError:
          "Chat is not connected. Reconnect before sending this action.",
      });
      return false;
    }
    if (
      kind === "consent" &&
      (!this.state.status ||
        this.state.statusError ||
        this.state.status.selfReady)
    )
      return false;
    let payload;
    try {
      payload = actionPayload(this.matchId, kind, reason, details);
    } catch (error) {
      this.update({
        actionError:
          error instanceof Error ? error.message : "Check your selection.",
      });
      return false;
    }
    const alive = this.capture(),
      revision = ++this.actionRevision;
    this.clearActionTimers();
    this.update({
      busy: kind,
      uncertain: null,
      actionError: null,
      retryAllowed: false,
    });
    this.actionTimers.add(
      this.schedule(() => {
        if (alive() && revision === this.actionRevision) this.markUncertain();
      }, 12000),
    );
    if (kind === "consent")
      for (const delay of [300, 1500, 4000])
        this.actionTimers.add(
          this.schedule(() => {
            if (
              alive() &&
              revision === this.actionRevision &&
              this.state.busy === "consent"
            )
              void this.refreshStatus();
          }, delay),
        );
    try {
      if (kind === "consent") {
        this.socket.emit(payload.event, payload.body);
      } else {
        const buffer = this.socket.sendBuffer;
        const before = buffer.length;
        this.socket.volatile.emit(payload.event, payload.body);
        // Socket.IO can still enqueue a volatile packet when a writable
        // transport has an expired heartbeat. Never replay a safety action.
        if (buffer.length > before) {
          buffer.splice(before, 1);
          this.markUncertain();
        }
      }
    } catch {
      this.markUncertain();
    }
    return true;
  };
  checkMatch = (allowRetry = true): Promise<void> => {
    if (!this.current() || this.state.ended) return Promise.resolve();
    if (allowRetry) this.matchRetryRequested = true;
    if (this.matchFlight) {
      this.matchAgain = true;
      return this.matchFlight;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.matchAgain = false;
        const mayRetry = this.matchRetryRequested;
        this.matchRetryRequested = false;
        const revision = this.actionRevision,
          started = this.now();
        this.update({ checkingMatch: true });
        try {
          const active = await this.deps.isActive(alive);
          if (!alive()) return;
          if (typeof active !== "boolean")
            throw Error("Could not verify match status.");
          if (!active) {
            this.end();
            return;
          }
          if (
            mayRetry &&
            this.state.uncertain &&
            this.state.uncertain !== "consent" &&
            revision === this.actionRevision &&
            started >= this.uncertainAt
          )
            this.update({
              retryAllowed: true,
              actionError:
                "The match is still active. The previous action may have been received. Review your choice before deliberately retrying.",
            });
        } catch (error) {
          if (alive() && this.state.uncertain)
            this.update({
              retryAllowed: false,
              actionError:
                error instanceof Error
                  ? error.message
                  : "Could not verify the match. Try checking again.",
            });
        }
      } while (alive() && this.matchAgain);
    };
    this.matchFlight = run().finally(() => {
      if (alive()) {
        this.matchFlight = null;
        this.update({ checkingMatch: false });
      }
    });
    return this.matchFlight;
  };
  end = () => {
    if (this.state.ended) return;
    this.clearActionTimers();
    this.close();
    this.update({
      ended: true,
      status: null,
      busy: null,
      uncertain: null,
      actionError: null,
      retryAllowed: false,
      checkingStatus: false,
      checkingMatch: false,
      statusError: null,
    });
    this.deps.photoCache?.clear();
    this.deps.onEnded();
  };
}
