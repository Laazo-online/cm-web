import { isFriendId } from "./friendsContracts";
export type WeeklyState =
  | "not_eligible"
  | "none"
  | "has_active_event_match"
  | "missed"
  | "matched"
  | "no_match"
  | "awaiting_reveal"
  | "in_progress"
  | "not_started";
export interface WeeklyQuestion {
  id: string;
  prompt: string;
  optionA: string;
  optionB: string;
  position: number;
  percentages?: { a: number; b: number } | null;
  userChoice: "a" | "b" | null;
}
export interface WeeklyMeta {
  id: string;
  theme: string;
  opensAt: string;
  closesAt: string;
  revealAt: string;
}
export interface WeeklyStatus {
  completedAtClose?:boolean;
  state: WeeklyState;
  week: WeeklyMeta | null;
  questions: WeeklyQuestion[];
  answeredCount: number;
  matchId: string | null;
}
export interface WeeklyMatch {
  id: string;
  displayHandle: string | null;
}
const date = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
export function validWeeklyStatus(value: unknown): value is WeeklyStatus {
  if (!value || typeof value !== "object") return false;
  const s = value as WeeklyStatus;
  if (
    ![
      "not_eligible",
      "none",
      "has_active_event_match",
      "missed",
      "matched",
      "no_match",
      "awaiting_reveal",
      "in_progress",
      "not_started",
    ].includes(s.state) ||
    !Array.isArray(s.questions) ||
    !Number.isInteger(s.answeredCount) ||
    s.answeredCount < 0
  )
    return false;
  const ids = new Set<string>(),
    positions = new Set<number>();
  if (
    !s.questions.every(
      (q) =>
        q &&
        isFriendId(q.id) &&
        !ids.has(q.id) &&
        !!ids.add(q.id) &&
        typeof q.prompt === "string" &&
        typeof q.optionA === "string" &&
        typeof q.optionB === "string" &&
        Number.isInteger(q.position) &&
        q.position >= 0 &&
        !positions.has(q.position) &&
        !!positions.add(q.position) &&
        ["a", "b", null].includes(q.userChoice),
    ) ||
    s.answeredCount !== s.questions.filter((q) => q.userChoice !== null).length
  )
    return false;
  if (s.state === "not_eligible" || s.state === "none")
    return (
      s.week === null &&
      s.questions.length === 0 &&
      s.answeredCount === 0 &&
      s.matchId === null
    );
  const w = s.week;
  if (
    !w ||
    !isFriendId(w.id) ||
    typeof w.theme !== "string" ||
    !date(w.opensAt) ||
    !date(w.closesAt) ||
    !date(w.revealAt) ||
    Date.parse(w.opensAt) > Date.parse(w.closesAt) ||
    Date.parse(w.closesAt) > Date.parse(w.revealAt)
  )
    return false;
  if (s.state === "has_active_event_match")
    return (
      s.questions.length === 0 && s.answeredCount === 0 && s.matchId === null
    );
  const all = s.questions.length > 0 && s.answeredCount === s.questions.length;
  if (s.completedAtClose !== undefined && typeof s.completedAtClose !== "boolean") return false;
  const finished=s.completedAtClose ?? all;
  if (s.state === "matched") return finished && isFriendId(s.matchId);
  if (s.matchId !== null) return false;
  if (s.state === "no_match") return finished;
  if (s.state === "awaiting_reveal") return all;
  if (s.state === "missed") return !finished;
  if (s.state === "in_progress") return s.answeredCount > 0 && !all;
  return s.answeredCount === 0;
}
export function validWeeklyAnswer(
  value: unknown,
): value is { questionId: string; choice: "a" | "b" } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const b = value as Record<string, unknown>;
  return (
    Object.keys(b).length === 2 &&
    Object.keys(b).every((k) => ["questionId", "choice"].includes(k)) &&
    isFriendId(b.questionId) &&
    (b.choice === "a" || b.choice === "b")
  );
}
export function canAnswerWeek(status: WeeklyStatus | null, now = Date.now()) {
  return (
    !!status?.week &&
    ["not_started", "in_progress"].includes(status.state) &&
    status.questions.some((q) => q.userChoice === null) &&
    Date.parse(status.week.closesAt) > now
  );
}
export function sortWeeklyStatus(s: WeeklyStatus): WeeklyStatus {
  return {
    ...s,
    questions: [...s.questions].sort(
      (a, b) => a.position - b.position || a.id.localeCompare(b.id),
    ),
  };
}
