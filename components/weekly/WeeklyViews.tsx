"use client";
import { useState } from "react";
import Link from "next/link";
import { useWeeklyContext } from "./WeeklyShell";
import { useWeeklyEvent } from "@/hooks/useWeeklyEvent";
import { canAnswerWeek, type WeeklyState } from "@/lib/weeklyEventContracts";
import { LocalTime } from "@/components/chat/LocalTime";
const button =
  "rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40 focus-visible:outline-2";
export function weeklyCopy(state: WeeklyState) {
  return {
    not_eligible:
      "Weekly events are unavailable for your account right now. Check your account for updates.",
    none: "No weekly event is available yet. Check back later.",
    has_active_event_match:
      "An existing weekly event match occupies your event slot. You can join another event after it ends.",
    missed:
      "This event closed before all of your answers were saved. You can take part in a future event.",
    matched:
      "Your result for this event was a match. Check the current active chats below.",
    no_match:
      "No compatible partner was found for you in this event. You can take part again in a future event.",
    awaiting_reveal:
      "All your answers are saved. Results are pending; a match is not guaranteed.",
    in_progress:
      "Your saved answers are here. Continue with any unanswered question.",
    not_started:
      "Answer this event’s questions to take part in its compatibility pairing.",
  }[state];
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
      {s.action.message && (
        <p
          role={
            s.action.kind === "pending" || s.action.kind === "saved"
              ? "status"
              : "alert"
          }
        >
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
      <button
        className={button}
        disabled={s.loading}
        onClick={() => void s.owner.refresh()}
      >
        {s.loading ? "Refreshing event…" : "Refresh weekly event"}
      </button>
    </div>
  );
}
function Meta() {
  const s = useWeeklyContext(),
    w = s.data?.week;
  if (!w) return null;
  return (
    <section
      aria-label="Event schedule"
      className="space-y-2 rounded-2xl border border-(--border-subtle) p-5"
    >
      <h2 className="text-xl text-(--sand-300)">{w.theme || "Weekly event"}</h2>
      <p>
        Questions close: <LocalTime value={w.closesAt} kind="divider" />{" "}
        <LocalTime value={w.closesAt} />
      </p>
      <p>
        Results scheduled: <LocalTime value={w.revealAt} kind="divider" />{" "}
        <LocalTime value={w.revealAt} />
      </p>
      {s.data!.state !== "has_active_event_match" && (
        <p>
          Answers saved: {s.data!.answeredCount} of {s.data!.questions.length}
        </p>
      )}
    </section>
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
function Results() {
  const s = useWeeklyContext(),
    data = s.data;
  if (!data || !["matched", "has_active_event_match"].includes(data.state))
    return null;
  return (
    <section
      aria-label="Weekly event results"
      className="space-y-3 rounded-2xl border border-(--border-subtle) p-5"
    >
      <h2 className="text-xl text-(--sand-300)">Active weekly-event chats</h2>
      {s.resultsLoading && <p role="status">Checking active event chats…</p>}
      {s.resultsError && <p role="alert">{s.resultsError}</p>}
      {s.resultsVerified &&
        s.results.length > 0 &&
        s.results.map((m) => (
          <Link
            key={m.id}
            href={`/matches/${m.id}`}
            className="block underline"
          >
            Open event chat with {m.displayHandle ?? "Anonymous match"}
          </Link>
        ))}
      {s.resultsVerified &&
        data.state === "matched" &&
        !s.results.some((m) => m.id === data.matchId) && (
          <p>That event result is no longer in the active match list.</p>
        )}
      {s.resultsVerified &&
        data.state === "has_active_event_match" &&
        s.results.length === 0 && (
          <p>
            The event slot is active, but no chat could be verified in the
            current match list.
          </p>
        )}
      <button
        className={button}
        disabled={s.resultsLoading || !s.verified}
        onClick={() => void s.owner.refreshResults()}
      >
        Refresh event chats
      </button>
      <p>
        <Link className="underline" href="/matches">
          Review Matches
        </Link>
      </p>
    </section>
  );
}
export function WeeklyOverview() {
  const s = useWeeklyContext(),
    data = s.data;
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-5 [overflow-wrap:anywhere] sm:p-8">
      <h1 className="text-3xl text-(--sand-300)">Weekly event</h1>
      <AccountNote />
      <Feedback />
      {!data && !s.error && <p role="status">Loading weekly event…</p>}
      {data && (
        <>
          <p>{weeklyCopy(data.state)}</p>
          {data.state !== "not_eligible" && (
            <>
              <Meta />
              <section className="space-y-3">
                <h2 className="text-xl text-(--sand-300)">How it works</h2>
                <p>
                  Answer the available questions at your own pace before they
                  close. Your answers contribute to compatibility matching.
                </p>
                <p>
                  The weekly event has its own match slot, separate from your
                  regular matches. Completing answers does not guarantee a
                  match.
                </p>
              </section>
              {canAnswerWeek(data) && s.verified ? (
                <Link
                  className={button + " inline-block"}
                  href="/weekly-event/questions"
                >
                  {data.answeredCount
                    ? "Continue questions"
                    : "Start questions"}
                </Link>
              ) : ["not_started", "in_progress"].includes(data.state) &&
                data.questions.length === 0 ? (
                <p>No questions have been published for this event yet.</p>
              ) : null}
              <Results />
            </>
          )}
        </>
      )}
    </main>
  );
}
export function WeeklyQuestions() {
  const s = useWeeklyContext(),
    data = s.data,
    [selected, setSelected] = useState<string | null>(null),
    question =
      data?.questions.find((q) => q.id === selected) ??
      data?.questions.find((q) => q.userChoice === null) ??
      data?.questions[0];
  const choose = async (choice: "a" | "b") => {
    if (!question) return;
    const id = question.id;
    await s.owner.answer(id, choice);
    if (s.owner.snapshot().action.kind === "saved")
      setSelected((old) => (old === id ? null : old));
  };
  const disabled = (choice: "a" | "b") =>
    !s.verified ||
    !canAnswerWeek(data) ||
    s.action.kind === "pending" ||
    question?.userChoice !== null ||
    (s.action.kind === "uncertain" &&
      (!s.retryAllowed ||
        s.action.weekId !== data?.week?.id ||
        s.action.questionId !== question?.id ||
        s.action.choice !== choice));
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-5 [overflow-wrap:anywhere] sm:p-8">
      <Link className="underline" href="/weekly-event">
        Event overview
      </Link>
      <h1 className="text-3xl text-(--sand-300)">Weekly event questions</h1>
      <AccountNote />
      <Feedback />
      {!data && !s.error && <p role="status">Loading your questions…</p>}
      {data && (
        <>
          <p>{weeklyCopy(data.state)}</p>
          {data.state !== "not_eligible" && (
            <>
              <Meta />
              {["not_started", "in_progress"].includes(data.state) &&
              data.questions.length > 0 ? (
                <>
                  <nav
                    aria-label="Event questions"
                    className="flex flex-wrap gap-3"
                  >
                    {data.questions.map((q, i) => (
                      <button
                        className={button}
                        key={q.id}
                        onClick={() => setSelected(q.id)}
                        aria-pressed={q.id === question?.id}
                      >
                        Question {i + 1}
                        {q.userChoice !== null ? " · saved" : ""}
                      </button>
                    ))}
                  </nav>
                  {question && (
                    <section className="space-y-4 rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-5">
                      <h2 className="text-xl text-(--sand-300)">
                        {question.prompt}
                      </h2>
                      {question.userChoice !== null ? (
                        <p>
                          Your saved answer:{" "}
                          {question.userChoice === "a"
                            ? question.optionA
                            : question.optionB}
                        </p>
                      ) : (
                        <>
                          <p>
                            Choose one answer. It is saved when you select an
                            option.
                          </p>
                          {(["a", "b"] as const).map((choice) => (
                            <button
                              className={button + " block w-full text-left"}
                              key={choice}
                              disabled={disabled(choice)}
                              aria-pressed={
                                s.action.kind === "pending" &&
                                s.action.questionId === question.id &&
                                s.action.choice === choice
                              }
                              onClick={() => void choose(choice)}
                            >
                              {choice === "a"
                                ? question.optionA
                                : question.optionB}
                            </button>
                          ))}
                        </>
                      )}
                    </section>
                  )}
                </>
              ) : (
                <p>
                  There are no answerable questions right now. The current event
                  state is shown above.
                </p>
              )}
              <Results />
            </>
          )}
        </>
      )}
    </main>
  );
}
export function WeeklyEventCard({ subject }: { subject: string }) {
  const s = useWeeklyEvent(subject),
    data = s.data;
  if (data?.state === "not_eligible") return null;
  return (
    <section
      aria-label="Weekly event"
      className="m-3 space-y-2 rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-4"
    >
      <h2 className="text-lg text-(--sand-300)">
        <Link href="/weekly-event" className="underline">
          Weekly event
        </Link>
      </h2>
      {data ? (
        <>
          <p className="text-sm">{weeklyCopy(data.state)}</p>
          {data.week && <p className="text-sm">{data.week.theme}</p>}
          {canAnswerWeek(data) && s.verified && (
            <Link
              href="/weekly-event/questions"
              className="inline-block underline"
            >
              {data.answeredCount
                ? `Continue · ${data.answeredCount} of ${data.questions.length}`
                : "Start questions"}
            </Link>
          )}
        </>
      ) : (
        <p className="text-sm">
          {s.error
            ? "Weekly event status could not be loaded."
            : "Checking weekly event…"}
        </p>
      )}
      {s.error && (
        <button
          className="underline"
          disabled={s.loading}
          onClick={() => void s.owner.refresh()}
        >
          Retry weekly event
        </button>
      )}
    </section>
  );
}
