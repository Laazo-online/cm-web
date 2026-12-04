"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFriendsViewer } from "@/components/friends/FriendsShell";
import { useExplore } from "@/hooks/useExplore";
import { DialogFrame } from "@/components/chat/DialogFrame";
import { LocalTime } from "@/components/chat/LocalTime";
import { reportReasons } from "@/lib/threadActionContracts";
import { authGeneration } from "@/lib/authLifecycle";
import { clearExploreData } from "@/lib/exploreStore";
import { getOnboardingStatus, startMode } from "@/lib/onboarding";
import type { FriendsCard } from "@/lib/friendsContracts";
import { AccountError } from "@/components/onboarding/AccountError";
export function ExploreAccessError({
  message,
  clearCache,
}: {
  message: string;
  clearCache: boolean;
}) {
  useEffect(() => {
    if (clearCache) clearExploreData();
  }, [clearCache]);
  return <AccountError message={message} />;
}
const button =
  "rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40 focus-visible:outline-2";
function Card({ card }: { card: FriendsCard }) {
  return (
    <div className="space-y-3 [overflow-wrap:anywhere]">
      <p className="whitespace-pre-wrap">{card.pitch}</p>
      {card.questions?.map((q) => (
        <div key={q.questionKey}>
          <p className="text-sm text-(--smoke)">{q.questionText}</p>
          <p className="whitespace-pre-wrap">{q.answerText}</p>
        </div>
      ))}
      {card.funFact && <p>{card.funFact}</p>}
    </div>
  );
}
export function ExploreScreen({
  complete,
  started,
}: {
  complete: boolean;
  started: boolean;
}) {
  const viewer = useFriendsViewer(),
    available = ["active", "paused"].includes(viewer.status);
  useEffect(() => {
    if (!available || !complete) clearExploreData(viewer.id);
  }, [available, complete, viewer.id]);
  if (!available)
    return (
      <main className="mx-auto max-w-3xl space-y-4 p-6">
        <h1 className="text-3xl">Explore</h1>
        <p role="alert">Your account is unavailable.</p>
        <Link href="/friends/account" className="underline">
          Review your account or sign out
        </Link>
      </main>
    );
  if (!complete) return <LockedExplore subject={viewer.id} started={started} />;
  return <ExploreBoard key={viewer.id} subject={viewer.id} />;
}
function LockedExplore({
  subject,
  started,
}: {
  subject: string;
  started: boolean;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<string | null>(null),
    pending = useRef(false),
    mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const activate = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    const generation = authGeneration(),
      current = () => mounted.current && generation === authGeneration();
    try {
      const s = await getOnboardingStatus();
      if (!current()) return;
      if (s.error || !s.data || s.subject !== subject) {
        setError(s.error ?? "Your account changed. Refresh Explore.");
        return;
      }
      if (s.data.friends.completed) {
        router.refresh();
        return;
      }
      if (!s.data.friends.started) {
        const result = await startMode(subject, "friends");
        if (!current()) return;
        if (result.error) {
          setError(result.error);
          return;
        }
      }
      router.push("/onboarding/friends/questions");
    } catch {
      if (current())
        setError("Could not verify Friends activation. Refresh and try again.");
    } finally {
      pending.current = false;
      if (current()) setBusy(false);
    }
  };
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-6 sm:p-10">
      <h1 className="text-3xl text-(--sand-300)">
        Explore is a Friends thing.
      </h1>
      <p>
        Activate Friends mode and finish its questions to discover people
        through their profile cards.
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        className={button}
        disabled={busy}
        onClick={() => void activate()}
      >
        {busy
          ? "Checking Friends…"
          : started
            ? "Continue Friends setup"
            : "Activate Friends"}
      </button>
    </main>
  );
}
function ExploreBoard({ subject }: { subject: string }) {
  const state = useExplore(subject),
    [selected, setSelected] = useState<string | null>(null),
    [own, setOwn] = useState(false),
    [report, setReport] = useState(false),
    [drafts, setDrafts] = useState<
      Record<string, { message: string; reason: string; details: string }>
    >({});
  const root = useRef<HTMLElement>(null),
    action = state.action,
    pending = action.kind === "pending",
    current =
      state.candidates.find((c) => c.candidateId === selected) ??
      (["pending", "uncertain"].includes(action.kind) &&
      action.candidate?.candidateId === selected
        ? action.candidate
        : undefined),
    draft = selected
      ? (drafts[selected] ?? { message: "", reason: "", details: "" })
      : { message: "", reason: "", details: "" };
  const edit = (patch: Partial<typeof draft>) => {
    if (selected)
      setDrafts((old) => ({ ...old, [selected]: { ...draft, ...patch } }));
  };
  const open = (id: string) => {
    setSelected(id);
    setReport(
      action.candidate?.candidateId === id &&
        ["pending", "uncertain", "failed"].includes(action.kind) &&
        action.operation === "report",
    );
    state.owner.opened(id);
  };
  const close = () => {
    setSelected(null);
    setReport(false);
    setOwn(false);
  };
  const disabled = (operation: "send" | "report") =>
    !state.verified ||
    pending ||
    (operation === "send" && (state.sendsRemainingToday ?? 0) <= 0) ||
    (action.kind === "uncertain" &&
      (!state.retryAllowed ||
        action.candidate?.candidateId !== selected ||
        action.operation !== operation));
  const submit = async (operation: "send" | "report") => {
    if (!current) return;
    const id = current.candidateId;
    await state.owner.act(
      id,
      operation,
      operation === "send" ? draft.message : draft.reason,
      draft.details,
    );
    if (
      ["saved", "conflict", "changed"].includes(
        state.owner.snapshot().action.kind,
      )
    )
      setSelected((old) => (old === id ? null : old));
  };
  const words = draft.message.trim()
      ? draft.message.trim().split(/\s+/).length
      : 0,
    canMore =
      state.servedIds.length < 8 &&
      (state.nextCursor !== null || state.hasUnservedCandidates);
  return (
    <main
      ref={root}
      tabIndex={-1}
      className="mx-auto max-w-5xl space-y-6 p-5 [overflow-wrap:anywhere] sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-(--sand-300)">Explore</h1>
        <button
          className={button}
          disabled={state.checking}
          onClick={() => void state.owner.refresh()}
        >
          {state.checking ? "Checking Explore…" : "Refresh Explore status"}
        </button>
      </div>
      {state.error && <p role="alert">{state.error}</p>}
      {state.pageError && (
        <p role="alert">
          {state.pageError} A card load may have used a rotation slot. Check
          status before requesting another batch.
        </p>
      )}
      {!state.revealed && !state.error && (
        <p role="status">Checking your Explore access…</p>
      )}
      {state.restricted && (
        <p>
          <Link href="/friends/account" className="underline">
            Review your account or sign out
          </Link>
          .
        </p>
      )}
      {action.message && (
        <div
          role={action.kind === "saved" ? "status" : "alert"}
          className="space-y-3 rounded-xl border border-(--border-subtle) p-4"
        >
          <p>{action.message}</p>
          {action.href && (
            <Link href={action.href} className="underline">
              {action.href.includes("requestId") ? "View request" : "Open chat"}
            </Link>
          )}
          {action.kind === "uncertain" && (
            <button
              className={button}
              disabled={state.checking}
              onClick={() => void state.owner.refresh()}
            >
              Check Explore status before retrying
            </button>
          )}
        </div>
      )}
      {pending && (
        <p role="status">
          Waiting for your{" "}
          {action.operation === "report" ? "report" : "request"} confirmation.
          Closing details will not cancel it.{" "}
          <button
            className="underline"
            onClick={() =>
              action.candidate && open(action.candidate.candidateId)
            }
          >
            View action
          </button>
        </p>
      )}
      {state.revealed && (
        <>
          <section
            aria-label="Explore availability"
            className="space-y-2 rounded-2xl border border-(--border-subtle) p-5"
          >
            <p className="text-lg text-(--sand-300)">
              Requests left: {state.sendsRemainingToday ?? "Checking…"}
            </p>
            <p>You can send up to two requests in a rolling 24 hours.</p>
            {state.rotatesAt && (
              <p>
                Next card rotation:{" "}
                <LocalTime value={state.rotatesAt} kind="divider" />{" "}
                <LocalTime value={state.rotatesAt} />
              </p>
            )}
            {state.requestSlotResetsAt.length > 0 && (
              <p>
                Next request slot:{" "}
                <LocalTime
                  value={[...state.requestSlotResetsAt].sort()[0]}
                  kind="divider"
                />{" "}
                <LocalTime value={[...state.requestSlotResetsAt].sort()[0]} />
              </p>
            )}
            {state.sendsRemainingToday === 0 && (
              <p>
                Both request slots are in use. You can still read and report
                cards.
              </p>
            )}
          </section>
          {state.ownCard && (
            <button
              className="w-full rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-5 text-left"
              onClick={() => setOwn(true)}
              aria-label="View your Friends card"
            >
              <span className="block text-lg text-(--sand-300)">
                Your Friends card
              </span>
              <span className="mt-2 block line-clamp-3">
                {state.ownCard.pitch}
              </span>
            </button>
          )}
          <section aria-labelledby="explore-people" className="space-y-3">
            <h2 id="explore-people" className="text-xl text-(--sand-300)">
              People to discover
            </h2>
            {state.loading && <p role="status">Loading Explore cards…</p>}
            {!state.loading && state.candidates.length === 0 && (
              <p>
                No new candidate cards to show right now. Check status later or
                return for the next rotation.
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {state.candidates.map((c) => (
                <button
                  key={c.candidateId}
                  className="min-w-0 space-y-3 rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-5 text-left"
                  onClick={() => open(c.candidateId)}
                  aria-label={
                    "Open Explore card for " +
                    (c.displayHandle ?? "Anonymous friend")
                  }
                >
                  <span className="block text-lg text-(--sand-300)">
                    {c.displayHandle ?? "Anonymous friend"}
                  </span>
                  <span className="block whitespace-pre-wrap">
                    {c.card.pitch}
                  </span>
                  <span className="block text-sm underline">
                    {state.openedIds.includes(c.candidateId)
                      ? "Viewed · Open card"
                      : "Open card"}
                  </span>
                </button>
              ))}
            </div>
          </section>
          {state.lockedCards.length > 0 && (
            <section aria-label="Recently sent requests" className="space-y-3">
              <h2 className="text-xl text-(--sand-300)">Recently sent</h2>
              {state.lockedCards.map((l) => (
                <div
                  key={l.friendMatchId}
                  className="rounded-2xl border border-dashed border-(--border-subtle) p-5"
                >
                  <p>Request sent · waiting for a reply</p>
                  <p className="text-sm">
                    Incoming replies and accepted friendships appear in{" "}
                    <Link href="/friends" className="underline">
                      Friends
                    </Link>
                    .
                  </p>
                </div>
              ))}
              <p className="text-sm">
                These tiles are temporary. Their disappearance does not cancel a
                request.
              </p>
            </section>
          )}
          {canMore && (
            <button
              className={button}
              disabled={
                state.loading ||
                state.checking ||
                !state.verified ||
                state.pageBlocked
              }
              onClick={() => void state.owner.more()}
            >
              {state.loading ? "Loading cards…" : "Load more Explore cards"}
            </button>
          )}
          {state.servedIds.length >= 8 && (
            <p>
              You have seen this rotation’s eight people. Sent and reported
              cards still count.
            </p>
          )}
        </>
      )}
      {((own && state.ownCard) || current) && state.revealed && (
        <DialogFrame
          title={
            own
              ? "Your Friends card"
              : report
                ? "Report this Explore card?"
                : "Explore card"
          }
          onClose={close}
          fallbackFocus={root}
        >
          {own && state.ownCard ? (
            <div className="space-y-4">
              <Card card={state.ownCard} />
              <Link className="underline" href="/friends/account">
                Update your Friends questions
              </Link>
            </div>
          ) : (
            current && (
              <div className="space-y-4">
                <p className="font-semibold text-(--sand-300)">
                  {current.displayHandle ?? "Anonymous friend"}
                </p>
                {report ? (
                  <>
                    <p>
                      Your report is private and excludes this person from
                      future Explore discovery. It does not submit a friend
                      request.
                    </p>
                    <fieldset disabled={pending} className="space-y-2">
                      <legend>Why are you reporting this person?</legend>
                      {reportReasons.map(([value, label]) => (
                        <label
                          key={value}
                          className="flex gap-3 rounded-xl border border-(--border-subtle) p-3"
                        >
                          <input
                            type="radio"
                            name="explore-report"
                            checked={draft.reason === value}
                            onChange={() => edit({ reason: value })}
                          />
                          {label}
                        </label>
                      ))}
                    </fieldset>
                    {draft.reason === "other" && (
                      <label className="block">
                        Additional details (optional)
                        <textarea
                          className="mt-2 min-h-28 w-full rounded-xl border bg-(--fern-900) p-3"
                          disabled={pending}
                          value={draft.details}
                          onChange={(e) => edit({ details: e.target.value })}
                        />
                      </label>
                    )}
                  </>
                ) : (
                  <>
                    <Card card={current.card} />
                    <label className="block">
                      Your opening message
                      <textarea
                        maxLength={500}
                        className="mt-2 min-h-28 w-full rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3"
                        disabled={pending}
                        value={draft.message}
                        onChange={(e) => edit({ message: e.target.value })}
                      />
                    </label>
                    <p className="text-sm">
                      {draft.message.length}/500 characters · {words}/100 words
                    </p>
                  </>
                )}
                {action.candidate?.candidateId === selected &&
                  action.message && <p role="alert">{action.message}</p>}
                {action.kind === "uncertain" && (
                  <button
                    className={button}
                    disabled={state.checking}
                    onClick={() => void state.owner.refresh()}
                  >
                    Check Explore status before retrying
                  </button>
                )}
                <div className="flex flex-wrap gap-3">
                  {report ? (
                    <>
                      <button
                        className={button}
                        disabled={pending}
                        onClick={() => setReport(false)}
                      >
                        Back to card
                      </button>
                      <button
                        className={button}
                        disabled={disabled("report") || !draft.reason}
                        onClick={() => void submit("report")}
                      >
                        {pending
                          ? "Submitting…"
                          : action.kind === "uncertain"
                            ? "Submit report again"
                            : "Submit report"}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className={button}
                        disabled={disabled("report")}
                        onClick={() => setReport(true)}
                      >
                        Report card
                      </button>
                      <button
                        className={button}
                        disabled={
                          disabled("send") ||
                          !draft.message.trim() ||
                          words > 100
                        }
                        onClick={() => void submit("send")}
                      >
                        {pending
                          ? "Sending…"
                          : action.kind === "uncertain"
                            ? "Send request again"
                            : "Send request"}
                      </button>
                    </>
                  )}
                </div>
              </div>
            )
          )}
        </DialogFrame>
      )}
    </main>
  );
}
