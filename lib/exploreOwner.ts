import {
  validExplorePage,
  validExploreStatus,
  validExploreSnapshot,
  type ExploreCandidate,
  type ExploreLock,
  type ExploreSnapshot,
} from "./exploreContracts";
import { isFriendId, type FriendsCard } from "./friendsContracts";
type Timer = ReturnType<typeof setTimeout>;
type Operation = "send" | "report";
export interface ExploreAction {
  kind:
    | "idle"
    | "pending"
    | "saved"
    | "failed"
    | "uncertain"
    | "changed"
    | "conflict";
  candidate?: ExploreCandidate;
  operation?: Operation;
  message?: string;
  href?: string;
}
export interface ExploreState {
  ownCard: FriendsCard | null;
  candidates: ExploreCandidate[];
  servedIds: string[];
  openedIds: string[];
  nextCursor: number | null;
  rotatesAt: string | null;
  sendsRemainingToday: number | null;
  requestSlotResetsAt: string[];
  lockedCards: ExploreLock[];
  hasUnservedCandidates: boolean;
  loading: boolean;
  checking: boolean;
  verified: boolean;
  revealed: boolean;
  restricted: boolean;
  error: string | null;
  pageError: string | null;
  pageBlocked: boolean;
  action: ExploreAction;
  retryAllowed: boolean;
}
interface Dependencies {
  readStatus: () => Promise<unknown>;
  readPage: (cursor: number, restore: boolean) => Promise<unknown>;
  send: (id: string, message: string) => Promise<unknown>;
  report: (id: string, reason?: string, details?: string) => Promise<unknown>;
  opened: (id: string) => Promise<unknown>;
  save: (snapshot: ExploreSnapshot) => void;
  clear: () => void;
  now?: () => number;
  schedule?: (fn: () => void, delay: number) => Timer;
  cancel?: (timer: Timer) => void;
}
export const initialExploreState: ExploreState = {
  ownCard: null,
  candidates: [],
  servedIds: [],
  openedIds: [],
  nextCursor: 0,
  rotatesAt: null,
  sendsRemainingToday: null,
  requestSlotResetsAt: [],
  lockedCards: [],
  hasUnservedCandidates: false,
  loading: false,
  checking: false,
  verified: false,
  revealed: false,
  restricted: false,
  error: null,
  pageError: null,
  pageBlocked: false,
  action: { kind: "idle" },
  retryAllowed: false,
};

export class ExploreOwner {
  private state = initialExploreState;
  private listeners = new Set<() => void>();
  private current = () => false;
  private life = 0;
  private revision = 0;
  private statusFlight: Promise<void> | null = null;
  private pageFlight = false;
  private again = false;
  private deliberate = false;
  private attempted = false;
  private excluded = new Set<string>();
  private timer?: Timer;
  private now: () => number;
  private schedule: NonNullable<Dependencies["schedule"]>;
  private cancel: NonNullable<Dependencies["cancel"]>;
  constructor(
    private subject: string,
    private deps: Dependencies,
    snapshot?: ExploreSnapshot,
  ) {
    this.now = deps.now ?? (() => Date.now());
    this.schedule = deps.schedule ?? ((fn, delay) => setTimeout(fn, delay));
    this.cancel = deps.cancel ?? ((timer) => clearTimeout(timer));
    if (validExploreSnapshot(snapshot, subject, this.now())) {
      this.state = { ...this.state, ...snapshot };
      this.attempted = true;
    }
  }
  snapshot = () => this.state;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  forget = () => {
    ++this.life;
    this.current = () => false;
    if (this.timer) this.cancel(this.timer);
    this.timer = undefined;
    this.excluded.clear();
    this.deps.clear();
    this.update({
      ownCard: null,
      candidates: [],
      servedIds: [],
      openedIds: [],
      lockedCards: [],
      action: { kind: "idle" },
      verified: false,
      revealed: false,
      retryAllowed: false,
    });
  };
  private update(patch: Partial<ExploreState>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }
  private capture() {
    const life = this.life;
    return () => life === this.life && this.current();
  }
  start(current: () => boolean) {
    const life = ++this.life;
    this.current = current;
    this.update({ verified: false, revealed: false });
    return () => {
      if (this.life !== life) return;
      ++this.life;
      this.current = () => false;
      this.statusFlight = null;
      this.pageFlight = false;
      this.again = false;
      this.deliberate = false;
      if (this.timer) this.cancel(this.timer);
      this.timer = undefined;
      this.update({
        verified: false,
        revealed: false,
        checking: false,
        loading: false,
        ...(this.state.action.kind === "pending"
          ? {
              action: {
                ...this.state.action,
                kind: "uncertain" as const,
                message:
                  "The action was interrupted and could not be confirmed. Check Explore status before retrying.",
              },
              retryAllowed: false,
            }
          : {}),
      });
    };
  }
  private persist() {
    const s = this.state;
    if (s.ownCard && s.rotatesAt && Date.parse(s.rotatesAt) > this.now())
      this.deps.save({
        ownCard: s.ownCard,
        candidates: s.candidates,
        servedIds: s.servedIds,
        openedIds: s.openedIds,
        nextCursor: s.nextCursor,
        rotatesAt: s.rotatesAt,
      });
  }
  private resetRotation(rotatesAt: string | null) {
    this.deps.clear();
    this.attempted = false;
    this.update({
      candidates: [],
      servedIds: [],
      openedIds: [],
      nextCursor: 0,
      rotatesAt,
      lockedCards: [],
      pageError: null,
      pageBlocked: false,
    });
  }
  private deny(error: unknown) {
    const status = (error as { status?: number })?.status;
    if ([401, 403, 409].includes(status ?? 0)) {
      if (!this.state.restricted) ++this.revision;
      if (this.timer) this.cancel(this.timer);
      this.timer = undefined;
      this.deps.clear();
      this.attempted = false;
      this.update({
        ownCard: null,
        candidates: [],
        servedIds: [],
        openedIds: [],
        lockedCards: [],
        revealed: false,
        restricted: true,
      });
      return true;
    }
    return false;
  }
  private clock() {
    if (this.timer) this.cancel(this.timer);
    this.timer = undefined;
    const at = [
      this.state.rotatesAt,
      ...this.state.requestSlotResetsAt,
      ...this.state.lockedCards.map((l) => l.expiresAt),
    ]
      .filter((v): v is string => !!v)
      .map(Date.parse)
      .filter((t) => t > this.now());
    if (!at.length) return;
    const alive = this.capture();
    this.timer = this.schedule(
      () => {
        if (!alive()) return;
        this.timer = undefined;
        if (
          this.state.rotatesAt &&
          Date.parse(this.state.rotatesAt) <= this.now()
        ) {
          ++this.revision;
          this.resetRotation(null);
          this.update({ verified: false });
        }
        this.update({
          lockedCards: this.state.lockedCards.filter(
            (l) => Date.parse(l.expiresAt) > this.now(),
          ),
        });
        void this.refresh(false);
      },
      Math.max(25, Math.min(Math.min(...at) - this.now() + 25, 2147483647)),
    );
  }
  refresh = (explicit = true): Promise<void> => {
    if (!this.current()) return Promise.resolve();
    this.deliberate ||= explicit;
    if (this.statusFlight) {
      this.again = true;
      return this.statusFlight;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.again = false;
        const version = this.revision,
          deliberate = this.deliberate;
        this.deliberate = false;
        this.update({ checking: true });
        try {
          const value = await this.deps.readStatus();
          if (!alive()) return;
          if (version !== this.revision) {
            this.again = true;
            this.deliberate ||= deliberate;
            continue;
          }
          if (
            !validExploreStatus(value) ||
            Date.parse(value.rotatesAt) <= this.now()
          )
            throw Error(
              "Could not verify Explore timing or status. Refresh to try again.",
            );
          const s = value;
          if (
            this.state.rotatesAt &&
            Date.parse(s.rotatesAt) < Date.parse(this.state.rotatesAt)
          )
            throw Error(
              "Explore status belongs to an older rotation. Refresh again.",
            );
          if (this.state.rotatesAt && this.state.rotatesAt !== s.rotatesAt)
            this.resetRotation(s.rotatesAt);
          for (const id of [
            ...(s.excludedCandidateIds ?? []),
            ...s.lockedCards.map((l) => l.recipientId),
          ])
            this.excluded.add(id);
          let action = this.state.action,
            retryAllowed = this.state.retryAllowed;
          if (action.kind === "uncertain" && deliberate && action.candidate) {
            const available =
              !this.excluded.has(action.candidate.candidateId) &&
              this.state.candidates.some(
                (c) => c.candidateId === action.candidate!.candidateId,
              );
            retryAllowed =
              available &&
              (action.operation === "report" || s.sendsRemainingToday > 0);
            if (!available)
              action = {
                ...action,
                kind: "changed",
                message:
                  "This person is no longer available in Explore. The previous action was not confirmed.",
              };
          }
          this.update({
            candidates: this.state.candidates.filter(
              (c) => !this.excluded.has(c.candidateId),
            ),
            rotatesAt: s.rotatesAt,
            sendsRemainingToday: s.sendsRemainingToday,
            requestSlotResetsAt: s.requestSlotResetsAt,
            lockedCards: s.lockedCards.filter(
              (l) =>
                Date.parse(l.expiresAt) > this.now() &&
                Date.parse(l.expiresAt) <= Date.parse(s.rotatesAt),
            ),
            hasUnservedCandidates: s.hasUnservedCandidates ?? false,
            verified: true,
            revealed: true,
            restricted: false,
            error: null,
            action,
            retryAllowed,
            ...(deliberate ? { pageBlocked: false } : {}),
          });
          this.persist();
          this.clock();
          const visibleIds = new Set(this.state.candidates.map(card => card.candidateId));
          const missing = s.servedCandidateIds?.some(id => !visibleIds.has(id) && !this.excluded.has(id));
          if (!this.attempted || missing) await this.loadPage(0, true);
          else if (this.state.nextCursor === null && s.hasUnservedCandidates && this.state.servedIds.length < 8)
            await this.loadPage(0);
        } catch (error) {
          if (alive()) {
            if (version !== this.revision) {
              this.again = true;
              this.deliberate ||= deliberate;
              continue;
            }
            this.deny(error);
            this.update({
              error:
                error instanceof Error
                  ? error.message
                  : "Could not refresh Explore.",
              verified: false,
              retryAllowed: false,
            });
          }
        }
      } while (alive() && this.again);
    };
    this.statusFlight = run().finally(() => {
      if (alive()) {
        this.statusFlight = null;
        this.update({ checking: false });
      }
    });
    return this.statusFlight;
  };
  private loadPage = async (cursor: number, restore = false) => {
    if (
      !this.current() ||
      this.pageFlight ||
      !this.state.verified ||
      this.state.pageBlocked
    )
      return;
    this.pageFlight = true;
    this.attempted = true;
    const alive = this.capture(),
      version = this.revision;
    this.update({ loading: true, pageError: null });
    try {
      const value = await this.deps.readPage(cursor, restore);
      if (!alive() || this.state.restricted) return;
      if (
        !validExplorePage(value, this.subject) ||
        Date.parse(value.rotatesAt) <= this.now()
      )
        throw Error(
          "Could not confirm these cards. Check status before loading another batch.",
        );
      const p = value;
      if (
        this.state.rotatesAt &&
        Date.parse(p.rotatesAt) < Date.parse(this.state.rotatesAt)
      )
        return;
      if (this.state.rotatesAt !== p.rotatesAt) {
        this.resetRotation(p.rotatesAt);
        this.attempted = true;
        void this.refresh(false);
      }
      const servedIds = [
          ...new Set([
            ...this.state.servedIds,
            ...p.candidates.map((c) => c.candidateId),
          ]),
        ].slice(0, 8),
        cards = new Map(this.state.candidates.map((c) => [c.candidateId, c]));
      for (const c of p.candidates)
        if (
          servedIds.includes(c.candidateId) &&
          !this.excluded.has(c.candidateId)
        )
          cards.set(c.candidateId, c);
      this.update({
        ownCard: p.ownCard,
        candidates: [...cards.values()].filter(
          (c) => !this.excluded.has(c.candidateId),
        ),
        servedIds,
        nextCursor: p.nextCursor,
        hasUnservedCandidates: p.nextCursor !== null,
        rotatesAt: p.rotatesAt,
        ...(version === this.revision
          ? {
              sendsRemainingToday: p.sendsRemainingToday,
              requestSlotResetsAt: p.requestSlotResetsAt,
            }
          : {}),
        pageError: null,
      });
      this.persist();
      this.clock();
      if (version !== this.revision) void this.refresh(false);
    } catch (error) {
      if (alive()) {
        const restricted = this.deny(error);
        this.update({
          pageError:
            error instanceof Error
              ? error.message
              : "Could not load Explore cards.",
          pageBlocked: true,
          ...(restricted ? { verified: false } : {}),
        });
      }
    } finally {
      if (alive()) {
        this.pageFlight = false;
        this.update({ loading: false });
        if (!this.attempted && this.state.verified && !this.state.pageBlocked)
          void this.refresh(false);
      }
    }
  };
  more = () => {
    if (
      this.state.servedIds.length >= 8 ||
      this.state.pageBlocked ||
      (!this.state.hasUnservedCandidates && this.state.nextCursor === null)
    )
      return Promise.resolve();
    return this.loadPage(this.state.nextCursor ?? 0);
  };
  invalidate = () => {
    if (!this.current()) return;
    ++this.revision;
    void this.refresh(false);
  };
  opened = (id: string) => {
    if (
      !this.current() ||
      !this.state.verified ||
      this.state.openedIds.includes(id) ||
      !this.state.candidates.some((c) => c.candidateId === id)
    )
      return;
    this.update({ openedIds: [...this.state.openedIds, id] });
    this.persist();
    void this.deps.opened(id).catch(() => {});
  };
  act = async (
    id: string,
    operation: Operation,
    textOrReason: string,
    details?: string,
  ) => {
    const s = this.state,
      candidate = s.candidates.find((c) => c.candidateId === id);
    if (
      !this.current() ||
      !s.verified ||
      !candidate ||
      s.action.kind === "pending" ||
      (operation === "send" && (s.sendsRemainingToday ?? 0) <= 0)
    )
      return;
    if (
      s.action.kind === "uncertain" &&
      (!s.retryAllowed ||
        s.action.candidate?.candidateId !== id ||
        s.action.operation !== operation)
    )
      return;
    if (
      operation === "send" &&
      (!textOrReason.trim() ||
        textOrReason.trim().length > 500 ||
        textOrReason.trim().split(/\s+/).length > 100)
    )
      return;
    const alive = this.capture();
    ++this.revision;
    this.update({
      action: { kind: "pending", candidate, operation },
      retryAllowed: false,
    });
    try {
      const value = await (operation === "send"
        ? this.deps.send(id, textOrReason.trim())
        : this.deps.report(id, textOrReason, details));
      if (!alive()) return;
      const result = value as {
        id?: unknown;
        recipientId?: unknown;
        status?: unknown;
        createdAt?: unknown;
        reportId?: unknown;
      } | null;
      if (
        !result ||
        (operation === "send"
          ? !isFriendId(result.id) ||
            result.recipientId !== id ||
            result.status !== "pending" ||
            typeof result.createdAt !== "string" ||
            !Number.isFinite(Date.parse(result.createdAt))
          : !isFriendId(result.reportId))
      )
        throw Object.assign(
          Error("The action acknowledgment could not be verified."),
          { uncertain: true },
        );
      ++this.revision;
      this.excluded.add(id);
      const locks = this.state.lockedCards,
        resets = this.state.requestSlotResetsAt;
      let lock: ExploreLock | undefined;
      if (operation === "send") {
        const sentAt = result.createdAt as string,
          expiresAt = new Date(
            Math.min(
              Date.parse(sentAt) + 12 * 3600000,
              Date.parse(this.state.rotatesAt!),
            ),
          ).toISOString();
        lock = {
          friendMatchId: result.id as string,
          recipientId: id,
          sentAt,
          expiresAt,
        };
      }
      this.update({
        candidates: this.state.candidates.filter((c) => c.candidateId !== id),
        lockedCards:
          lock && Date.parse(lock.expiresAt) > this.now()
            ? [...locks, lock]
            : locks,
        sendsRemainingToday:
          operation === "send"
            ? Math.max(0, (this.state.sendsRemainingToday ?? 1) - 1)
            : this.state.sendsRemainingToday,
        requestSlotResetsAt:
          operation === "send"
            ? [
                ...resets,
                new Date(
                  Date.parse(result.createdAt as string) + 24 * 3600000,
                ).toISOString(),
              ]
            : resets,
        action: {
          kind: "saved",
          candidate,
          operation,
          message:
            operation === "send" ? "Friend request sent." : "Report submitted.",
        },
      });
      this.persist();
      this.clock();
      await this.refresh(false);
    } catch (error) {
      if (!alive()) return;
      ++this.revision;
      const e = error as {
          status?: number;
          uncertain?: boolean;
          code?: string;
          details?: { action?: unknown; friendMatchId?: unknown };
        },
        uncertain =
          e.uncertain ?? !(e.status && e.status >= 400 && e.status < 500);
      if (e.status === 409 && e.code === "ALREADY_REQUESTED") {
        this.excluded.add(id);
        const d = e.details,
          matchId = d?.friendMatchId,
          href = isFriendId(matchId)
            ? d?.action === "view_request"
              ? `/friends?requestId=${matchId}`
              : d?.action === "open_chat"
                ? `/friends/${matchId}`
                : undefined
            : undefined;
        this.update({
          candidates: this.state.candidates.filter((c) => c.candidateId !== id),
          action: {
            kind: "conflict",
            candidate,
            operation,
            message:
              error instanceof Error
                ? error.message
                : "This person is no longer available.",
            href,
          },
          retryAllowed: false,
        });
        this.persist();
        await this.refresh(false);
        return;
      }
      this.update({
        action: {
          kind: uncertain ? "uncertain" : "failed",
          candidate,
          operation,
          message: uncertain
            ? "The action could not be confirmed and may have completed. Check Explore status before deliberately retrying."
            : error instanceof Error
              ? error.message
              : "Could not complete the action.",
        },
        retryAllowed: false,
        ...(e.status === 429 ? { sendsRemainingToday: 0 } : {}),
      });
      if (!uncertain) await this.refresh(false);
    }
  };
}
