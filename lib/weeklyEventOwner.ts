import {
  canAnswerWeek,
  sortWeeklyStatus,
  validWeeklyStatus,
  type WeeklyStatus,
  type WeeklyMatch,
} from "./weeklyEventContracts";
import { isFriendId } from "./friendsContracts";
type Timer = ReturnType<typeof setTimeout>;
export interface WeeklyAction {
  kind: "idle" | "pending" | "saved" | "failed" | "uncertain" | "changed";
  weekId?: string;
  questionId?: string;
  choice?: "a" | "b";
  message?: string;
}
export interface WeeklySnapshot {
  data: WeeklyStatus | null;
  verified: boolean;
  loading: boolean;
  error: string | null;
  restricted: boolean;
  action: WeeklyAction;
  retryAllowed: boolean;
  results: WeeklyMatch[];
  resultsLoading: boolean;
  resultsVerified: boolean;
  resultsError: string | null;
}
interface Dependencies {
  read: () => Promise<unknown>;
  write: (
    weekId: string,
    questionId: string,
    choice: "a" | "b",
  ) => Promise<unknown>;
  matches: () => Promise<WeeklyMatch[]>;
  resultsEnabled?: boolean;
  now?: () => number;
  schedule?: (fn: () => void, delay: number) => Timer;
  cancel?: (timer: Timer) => void;
  remember?: (data: WeeklyStatus) => void;
  forget?: () => void;
}
const initialWeeklySnapshot: WeeklySnapshot = {
  data: null,
  verified: false,
  loading: false,
  error: null,
  restricted: false,
  action: { kind: "idle" },
  retryAllowed: false,
  results: [],
  resultsLoading: false,
  resultsVerified: false,
  resultsError: null,
};
export class WeeklyEventOwner {
  private state = initialWeeklySnapshot;
  private listeners = new Set<() => void>();
  private current = () => false;
  private life = 0;
  private revision = 0;
  private flight: Promise<void> | null = null;
  private again = false;
  private explicit = false;
  private timer?: Timer;
  private resultRevision = 0;
  private resultFlight: Promise<void> | null = null;
  private resultAgain = false;
  private now: () => number;
  private schedule: NonNullable<Dependencies["schedule"]>;
  private cancel: NonNullable<Dependencies["cancel"]>;
  constructor(private deps: Dependencies, cached?: WeeklyStatus) {
    this.now = deps.now ?? (() => Date.now());
    this.schedule = deps.schedule ?? ((fn, delay) => setTimeout(fn, delay));
    this.cancel = deps.cancel ?? ((timer) => clearTimeout(timer));
    if (cached) this.state = { ...this.state, data: cached };
  }
  snapshot = () => this.state;
  serverSnapshot = () => initialWeeklySnapshot;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(patch: Partial<WeeklySnapshot>) {
    this.state = { ...this.state, ...patch };
    for (const fn of this.listeners) fn();
  }
  private capture() {
    const life = this.life;
    return () => life === this.life && this.current();
  }
  start(current: () => boolean, cached?: WeeklyStatus) {
    const life = ++this.life;
    this.current = current;
    this.update({ data: cached ?? this.state.data, verified: false });
    this.clock();
    return () => {
      if (this.life !== life) return;
      ++this.life;
      this.current = () => false;
      this.flight = null;
      this.again = false;
      this.explicit = false;
      this.resultFlight = null;
      this.resultAgain = false;
      if (this.timer) this.cancel(this.timer);
      this.timer = undefined;
      this.update({
        data: null,
        verified: false,
        loading: false,
        results: [],
        resultsLoading: false,
        resultsVerified: false,
        action: { kind: "idle" },
        retryAllowed: false,
      });
    };
  }
  private deny(error: unknown) {
    if ([401, 403, 409].includes((error as { status?: number })?.status ?? 0)) {
      this.deps.forget?.();
      ++this.revision;
      ++this.resultRevision;
      if (this.timer) this.cancel(this.timer);
      this.timer = undefined;
      this.update({
        data: null,
        verified: false,
        restricted: true,
        error:
          error instanceof Error
            ? error.message
            : "Your weekly event access changed. Refresh your account.",
        results: [],
        resultsVerified: false,
      });
    }
  }
  private clock() {
    if (this.timer) this.cancel(this.timer);
    this.timer = undefined;
    const w = this.state.data?.week;
    if (!w) return;
    const at = [w.opensAt, w.closesAt, w.revealAt]
      .map(Date.parse)
      .filter((t) => t > this.now());
    if (!at.length) return;
    const alive = this.capture();
    this.timer = this.schedule(
      () => {
        if (!alive()) return;
        this.timer = undefined;
        this.update({ data: null, results: [] });
        this.invalidate();
      },
      Math.max(25, Math.min(Math.min(...at) - this.now() + 25, 2147483647)),
    );
  }
  private apply(data: WeeklyStatus) {
    ++this.resultRevision;
    this.update({
      data: sortWeeklyStatus(data),
      verified: true,
      restricted: false,
      error: null,
      resultsVerified: false,
      ...(!["matched", "has_active_event_match"].includes(data.state)
        ? { results: [], resultsError: null }
        : {}),
    });
    this.clock();
    if (this.deps.resultsEnabled) void this.refreshResults();
  }
  refresh = (explicit = true): Promise<void> => {
    if (!this.current()) return Promise.resolve();
    this.explicit ||= explicit;
    if (this.flight) {
      this.again = true;
      return this.flight;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.again = false;
        const version = this.revision,
          deliberate = this.explicit;
        this.explicit = false;
        this.update({ loading: true });
        try {
          const value = await this.deps.read();
          if (!alive()) return;
          if (version !== this.revision) {
            this.again = true;
            this.explicit ||= deliberate;
            continue;
          }
          if (!validWeeklyStatus(value))
            throw Error(
              "Could not verify weekly event status. Refresh to try again.",
            );
          let action = this.state.action,
            retryAllowed = this.state.retryAllowed;
          if (action.kind === "uncertain" && deliberate) {
            const sameWeek = value.week?.id === action.weekId,
              q = sameWeek
                ? value.questions.find((q) => q.id === action.questionId)
                : undefined;
            if (q?.userChoice === action.choice) {
              action = {
                ...action,
                kind: "saved",
                message: "Your answer is saved.",
              };
              retryAllowed = false;
            } else if (
              !sameWeek ||
              !q ||
              q.userChoice !== null ||
              !canAnswerWeek(value, this.now())
            ) {
              action = {
                ...action,
                kind: "changed",
                message: !sameWeek
                  ? "The weekly event changed. The previous submission could not be confirmed."
                  : "This question or event changed. The current server answer has been kept.",
              };
              retryAllowed = false;
            } else retryAllowed = true;
          }
          this.apply(value);
          if (action.kind !== "pending" && action.kind !== "uncertain")
            this.deps.remember?.(this.state.data!);
          this.update({ action, retryAllowed });
        } catch (error) {
          if (alive()) {
            if (version !== this.revision) {
              this.again = true;
              this.explicit ||= deliberate;
              continue;
            }
            this.deny(error);
            this.update({
              verified: false,
              retryAllowed: false,
              error:
                error instanceof Error
                  ? error.message
                  : "Could not refresh the weekly event.",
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
    ++this.resultRevision;
    this.update({ verified: false, resultsVerified: false });
    void this.refresh(false);
  };
  refreshResults = (): Promise<void> => {
    if (
      !this.current() ||
      !this.deps.resultsEnabled ||
      !this.state.data ||
      this.state.data.state === "not_eligible" ||
      !this.state.verified
    )
      return Promise.resolve();
    if (this.resultFlight) {
      this.resultAgain = true;
      return this.resultFlight;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.resultAgain = false;
        const revision = this.resultRevision;
        this.update({ resultsLoading: true });
        try {
          const rows = await this.deps.matches();
          if (!alive()) return;
          if (revision !== this.resultRevision) {
            this.resultAgain =
              !!this.state.data &&
              this.state.data.state !== "not_eligible" &&
              this.state.verified;
            continue;
          }
          if (
            !Array.isArray(rows) ||
            !rows.every(
              (r) =>
                r &&
                isFriendId(r.id) &&
                (r.displayHandle === null ||
                  typeof r.displayHandle === "string"),
            ) ||
            new Set(rows.map((r) => r.id)).size !== rows.length
          )
            throw Error("Could not verify active event chats.");
          this.update({
            results: rows,
            resultsVerified: true,
            resultsError: null,
          });
        } catch (error) {
          if (alive() && revision === this.resultRevision) {
            this.deny(error);
            this.update({
              resultsVerified: false,
              resultsError:
                error instanceof Error
                  ? error.message
                  : "Could not load event chats.",
            });
          }
        }
      } while (alive() && this.resultAgain);
    };
    this.resultFlight = run().finally(() => {
      if (alive()) {
        this.resultFlight = null;
        this.update({ resultsLoading: false });
      }
    });
    return this.resultFlight;
  };
  answer = async (questionId: string, choice: "a" | "b") => {
    const s = this.state,
      q = s.data?.questions.find((q) => q.id === questionId);
    if (
      !this.current() ||
      !s.verified ||
      !canAnswerWeek(s.data, this.now()) ||
      !q ||
      q.userChoice !== null ||
      !["a", "b"].includes(choice) ||
      s.action.kind === "pending"
    )
      return;
    if (
      s.action.kind === "uncertain" &&
      (!s.retryAllowed ||
        s.action.weekId !== s.data?.week?.id ||
        s.action.questionId !== questionId ||
        s.action.choice !== choice)
    )
      return;
    const weekId = s.data!.week!.id,
      alive = this.capture();
    this.deps.forget?.();
    ++this.revision;
    this.update({
      action: {
        kind: "pending",
        weekId,
        questionId,
        choice,
        message: "Saving your answer…",
      },
      retryAllowed: false,
    });
    try {
      const value = await this.deps.write(weekId, questionId, choice);
      if (!alive()) return;
      if (
        !validWeeklyStatus(value) ||
        value.week?.id !== weekId ||
        value.questions.find((q) => q.id === questionId)?.userChoice !== choice
      )
        throw Object.assign(Error("Could not verify the saved answer."), {
          uncertain: true,
        });
      ++this.revision;
      const current = this.state.data;
      if (
        !this.state.restricted &&
        current?.week?.id === weekId &&
        current.state !== "not_eligible" &&
        current.answeredCount <= value.answeredCount &&
        (canAnswerWeek(current, this.now()) ||
          !["not_started", "in_progress"].includes(value.state))
      )
        this.apply(value);
      this.update({
        verified: false,
        action: {
          kind: "saved",
          weekId,
          questionId,
          choice,
          message: "Answer saved.",
        },
        retryAllowed: false,
      });
      await this.refresh(false);
    } catch (error) {
      if (!alive()) return;
      ++this.revision;
      const e = error as { status?: number; uncertain?: boolean },
        uncertain =
          e.uncertain ?? !(e.status && e.status >= 400 && e.status < 500);
      if (e.status === 401 || e.status === 403) this.deny(error);
      this.update({
        action: {
          kind: uncertain ? "uncertain" : "failed",
          weekId,
          questionId,
          choice,
          message: uncertain
            ? "The answer could not be confirmed and may have been saved. Check current event status before retrying."
            : error instanceof Error
              ? error.message
              : "Could not save your answer.",
        },
        retryAllowed: false,
      });
      if (!uncertain) await this.refresh(false);
    }
  };
}
