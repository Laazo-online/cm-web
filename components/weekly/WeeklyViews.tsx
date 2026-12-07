"use client";
import { useEffect, useRef, useState } from "react";
import { ReturnLink } from "@/components/ReturnLink";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWeeklyContext } from "./WeeklyShell";
import { canAnswerWeek, type WeeklyState } from "@/lib/weeklyEventContracts";
const button =
  "rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40 focus-visible:outline-2";
const page =
  "mx-auto w-full max-w-[600px] px-6 pt-3 pb-8 text-(--text) [overflow-wrap:anywhere]";
const primary =
  "mt-8 flex min-h-14 w-full items-center justify-center rounded-full bg-(--accent) px-6 py-3 font-semibold text-(--accent-text) disabled:opacity-50";

function revealDay(value: string | undefined) {
  return value
    ? new Date(value).toLocaleDateString(undefined, { weekday: "long" })
    : "Saturday";
}

function Feedback() {
  const s = useWeeklyContext();
  return (
    <div className="space-y-3">
      {s.error && <p role="alert">{s.error}</p>}
      {s.restricted && (
        <p>
          <Link href={s.viewer.accountHref} className="underline">
            Review your account or sign out
          </Link>
          .
        </p>
      )}
      {s.action.message && s.action.kind !== "saved" && (
        <p role={s.action.kind === "pending" ? "status" : "alert"}>
          {s.action.message}
        </p>
      )}
      {s.action.kind === "pending" && (
        <p>Leaving this page will not cancel the save.</p>
      )}
      {s.action.kind === "uncertain" && (
        <button
          className={button}
          disabled={s.loading}
          onClick={() => void s.owner.refresh()}
        >
          Check current event status
        </button>
      )}
      {s.error && (
        <button
          className={button}
          disabled={s.loading}
          onClick={() => void s.owner.refresh()}
        >
          {s.loading ? "Refreshing event…" : "Try again"}
        </button>
      )}
    </div>
  );
}
function AccountNote() {
  const { viewer } = useWeeklyContext();
  return (
    <>
      {viewer.status === "paused" && (
        <p role="status">
          Your profile is paused. You can save answers, but event pairing
          includes only active eligible accounts.{" "}
          <Link href={viewer.accountHref} className="underline">
            Review your account
          </Link>
          .
        </p>
      )}
      {viewer.profileStatus !== "ready" && (
        <p>
          Your Dating profile is{" "}
          {viewer.profileStatus === "failed"
            ? "awaiting a retry"
            : "still processing"}
          . Check your account for updates.
        </p>
      )}
    </>
  );
}
export function WeeklyOverview() {
  const s = useWeeklyContext(),
    data = s.data;
  const day = revealDay(data?.week?.revealAt);
  const labels: Record<WeeklyState, string> = {
    not_started: "Start",
    in_progress: `Continue — ${data?.answeredCount} of ${data?.questions.length}`,
    awaiting_reveal: `Matches reveal on ${day}`,
    matched: "Your Event match is ready",
    has_active_event_match: "Your Event match is active",
    missed: "Join next week",
    no_match: "Join next week",
    none: "Check back Monday",
    not_eligible: "Weekly Event is unavailable",
  };
  return (
    <main className={page}>
      <div className="pt-10">
        <h1 className="text-[44px] leading-[48px] tracking-[-1px]">
          Weekly Event
        </h1>
        {data?.week && (
          <p className="mt-3 font-mono text-sm tracking-[1.6px] text-(--text-muted) uppercase">
            <span className="text-(--accent)">Theme</span> - {data.week.theme}
          </p>
        )}
        <Feedback />
        <AccountNote />
        {!data && !s.error && <p role="status">Loading weekly event…</p>}
        {data && (
          <>
            <ul className="mt-11 space-y-7">
              {[
                `Answer ${data.questions.length || 5} quick questions this week, in any order, at your own pace.`,
                "Get a match chosen for compatibility with this week’s answers.",
                "Your answers also improve your regular matchmaking, not just this week’s pairing.",
                "One match, max — your best one, not a leaderboard.",
                "Miss a week? No penalty — join again next week.",
              ].map((line) => (
                <li
                  key={line}
                  className="flex gap-3 text-lg leading-[26px] text-(--text-muted)"
                >
                  <span
                    aria-hidden
                    className="mt-[9px] size-2 shrink-0 rounded-full bg-(--accent)"
                  />
                  {line}
                </li>
              ))}
            </ul>
            {data.state === "has_active_event_match" && (
              <p className="mt-8 text-[15px] leading-[22px] text-(--text-muted)">
                You have an active Weekly Event match. When it ends, you can
                join again.
              </p>
            )}
            {canAnswerWeek(data) ? (
              <Link replace className={primary} href="/weekly-event/questions">
                {labels[data.state]}
              </Link>
            ) : data.state === "matched" || data.state === "has_active_event_match" ? (
              <Link className={primary} href="/matches">View in Dating</Link>
            ) : (
              <button className={primary} disabled>
                {labels[data.state]}
              </button>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export function WeeklyQuestions() {
  const s = useWeeklyContext(),
    data = s.data;
  const router = useRouter();
  const answeredWeek = useRef<string | null>(null);
  useEffect(() => {
    if (!s.verified || !data || canAnswerWeek(data)) return;
    if (data.state === "awaiting_reveal" && data.week?.id === answeredWeek.current) return;
    router.replace("/matches");
  }, [data, s.verified, router]);
  const [selected, setSelected] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const saved =
    s.action.kind === "saved" && data?.week?.id === s.action.weekId
      ? data?.questions.find(
          (q) => q.id === s.action.questionId && q.userChoice !== null,
        )
      : undefined;
  const revealing = saved && dismissed !== saved.id ? saved : undefined;
  const revealId = revealing?.id;
  useEffect(() => {
    if (!revealId) return;
    const timer = window.setTimeout(() => setDismissed(revealId), 1300);
    return () => clearTimeout(timer);
  }, [revealId]);
  const question =
    revealing ??
    data?.questions.find((q) => q.id === selected && q.userChoice === null) ??
    data?.questions.find((q) => q.userChoice === null);
  const accepting = data && ["not_started", "in_progress"].includes(data.state);
  const completed = data?.state === "awaiting_reveal";
  const tally =
    revealing?.userChoice && revealing.percentages?.[revealing.userChoice];
  return (
    <main className={page}>
      <header className="flex items-center justify-between gap-4 text-sm text-(--text-muted)">
        <ReturnLink href="/matches" className="py-2 underline">Back to Dating</ReturnLink>
        {data && data.questions.length > 0 && (
          <span className="font-mono">{data.answeredCount} of {data.questions.length}</span>
        )}
      </header>
      <div className="pt-9">
        <Feedback />
        <AccountNote />
        {!data && !s.error && <p role="status">Loading your questions…</p>}
        {question && (accepting || revealing) ? (
          <>
            <h1 className="text-[26px] leading-8 tracking-[-0.6px]">
              {question.prompt}
            </h1>
            <div className="mt-7 grid gap-3">
              {(["a", "b"] as const).map((choice) => {
                const chosen =
                  question.userChoice === choice ||
                  (s.action.kind === "pending" &&
                    s.action.questionId === question.id &&
                    s.action.choice === choice);
                const disabled =
                  !!revealing ||
                  !s.verified ||
                  !canAnswerWeek(data) ||
                  s.action.kind === "pending" ||
                  (s.action.kind === "uncertain" &&
                    (!s.retryAllowed ||
                      s.action.questionId !== question.id ||
                      s.action.weekId !== data?.week?.id ||
                      s.action.choice !== choice));
                return (
                  <button
                    key={choice}
                    disabled={disabled}
                    aria-pressed={chosen}
                    className={`rounded-[22px] border bg-(--surface) p-5 text-left text-base leading-[22px] ${chosen ? "border-(--accent) font-semibold" : "border-(--hairline) disabled:opacity-50"}`}
                    onClick={() => {
                      answeredWeek.current = data?.week?.id ?? null;
                      void s.owner.answer(question.id, choice);
                    }}
                  >
                    {choice === "a" ? question.optionA : question.optionB}
                  </button>
                );
              })}
            </div>
            {revealing && (
              <p role="status" className="mt-4 text-(--accent)">
                {typeof tally === "number"
                  ? `You’re with ${tally}% of your campus`
                  : revealing.percentages === null
                    ? "You’re the first to answer"
                    : "Answer saved."}
              </p>
            )}
            {accepting &&
              !revealing &&
              data.questions.filter((q) => q.userChoice === null).length >
                1 && (
                <details className="mt-6 text-sm text-(--text-muted)">
                  <summary className="cursor-pointer">
                    Choose a question
                  </summary>
                  <div className="mt-2 grid gap-1">
                    {data.questions.map(
                      (q, i) =>
                        q.userChoice === null && (
                          <button
                            key={q.id}
                            className="py-2 text-left"
                            disabled={
                              s.action.kind === "pending" ||
                              s.action.kind === "uncertain"
                            }
                            onClick={(e) => {
                              setSelected(q.id);
                              e.currentTarget
                                .closest("details")
                                ?.removeAttribute("open");
                            }}
                          >
                            Question {i + 1} · {q.prompt}
                          </button>
                        ),
                    )}
                  </div>
                </details>
              )}
          </>
        ) : (
          data && (
            <div className="mx-auto max-w-sm py-12 text-center">
              <h1 className="text-[32px]">
                {completed ? "You’re in." : "Weekly Event"}
              </h1>
              <p className="mt-3 text-(--text-muted)">
                {completed
                  ? `Matches reveal on ${revealDay(data.week?.revealAt)}. We’ll let you know either way.`
                  : "There are no answerable questions right now."}
              </p>
              <ReturnLink
                className={primary}
                href="/matches"
              >
                {completed ? "Done" : "Back to Dating"}
              </ReturnLink>
            </div>
          )
        )}
      </div>
    </main>
  );
}
