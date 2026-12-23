"use client";
import { formatHandle } from "@/lib/avatars";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFriendsViewer } from "@/components/friends/FriendsShell";
import { useExplore } from "@/hooks/useExplore";
import { DialogFrame } from "@/components/chat/DialogFrame";
import { CompassIcon } from "@phosphor-icons/react/dist/ssr/Compass";
import { HeartIcon } from "@phosphor-icons/react/dist/ssr/Heart";
import "./explore.css";
import { reportReasons } from "@/lib/threadActionContracts";
import { authGeneration } from "@/lib/authLifecycle";
import { clearExploreData } from "@/lib/exploreStore";
import { getOnboardingStatus, startMode } from "@/lib/onboarding";
import {
  countFriendRequestWords,
  FRIEND_REQUEST_MAX_WORDS,
  FRIEND_REQUEST_WORD_LIMIT_ERROR,
  type FriendsCard,
} from "@/lib/friendsContracts";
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
    <div className="space-y-3.5 rounded-2xl border border-(--hairline) bg-(--surface-muted) p-4 [overflow-wrap:anywhere]">
      {!card.questions?.length && (
        <p className="whitespace-pre-wrap text-[15px] leading-[22px]">
          {card.pitch}
        </p>
      )}
      {card.questions?.map((q, index) => (
        <div key={q.questionKey} className="space-y-2">
          <div className="border-l-2 border-(--accent) pl-2.5">
            <p className="font-mono text-[11px] tracking-wide text-(--accent) uppercase">
              Question {index + 1}
            </p>
            <p className="text-[13px] text-(--text-muted)">{q.questionText}</p>
          </div>
          <p className="whitespace-pre-wrap rounded-xl bg-(--surface) px-3 py-2.5 text-[15px] leading-[22px]">
            {q.answerText}
          </p>
        </div>
      ))}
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
    <main className="flex h-full flex-col items-center justify-center gap-3 overflow-y-auto px-6 text-center">
      <CompassIcon size={40} className="text-(--text-faint)" />
      <h1 className="text-2xl leading-tight tracking-tight text-(--sand-300)">
        Explore is a Friends thing.
      </h1>
      <p className="max-w-[280px] text-sm leading-[21px] text-(--text-muted)">
        Activate Friends mode and finish its onboarding to unlock candidate
        cards here.
      </p>
      {error && <p role="alert">{error}</p>}
      <button
        className="mt-2 rounded-full lz-primary px-6 py-3 font-semibold"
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
  const [now, setNow] = useState(() => Date.now());
  const [showWordLimitError, setShowWordLimitError] = useState(false);
  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 60000);
    return () => window.clearInterval(clock);
  }, []);
  const remaining = state.rotatesAt ? Date.parse(state.rotatesAt) - now : null;
  const hour = 3600000;
  const reset = state.requestSlotResetsAt
    .map(Date.parse)
    .filter((time) => time > now)
    .sort((a, b) => a - b)[0];
  const counter = useRef<HTMLDivElement>(null);
  const heart = useRef<HTMLSpanElement>(null);
  const [sendPresentation, setSendPresentation] = useState<{
    candidateId: string;
    quota: number | null;
  } | null>(null);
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
  const presentingSend =
    sendPresentation !== null &&
    action.operation === "send" &&
    action.candidate?.candidateId === sendPresentation.candidateId &&
    (pending || action.kind === "saved");
  const confirmedSend = presentingSend && action.kind === "saved";
  const displayedQuota = presentingSend
    ? sendPresentation.quota
    : state.sendsRemainingToday;

  useEffect(() => {
    if (!confirmedSend || !sendPresentation) return;
    let flight: Animation | undefined;
    const land = () => {
      setSendPresentation((old) => (old === sendPresentation ? null : old));
    };
    const frame = requestAnimationFrame(() => {
      setSelected((old) => (old === sendPresentation.candidateId ? null : old));
      const icon = heart.current;
      const number = counter.current;
      if (
        !icon ||
        !number ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        land();
        return;
      }

      const target = number.getBoundingClientRect();
      if (target.bottom <= 0 || target.top >= window.innerHeight) {
        land();
        return;
      }
      const fromX = window.innerWidth / 2;
      const fromY = window.innerHeight / 2;
      const toX = target.x + target.width / 2;
      const toY = target.y + target.height / 2;
      const position = (x: number, y: number, scale: number) =>
        `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
      const impact = position(toX, toY, 1.35);

      flight = icon.animate(
        [
          { transform: position(fromX, fromY, 0.45), opacity: 0, offset: 0 },
          {
            transform: position(fromX, fromY, 1.1),
            opacity: 1,
            offset: 0.22,
            easing: "ease-in-out",
          },
          {
            transform: position((fromX + toX) / 2 + 24, (fromY + toY) / 2 - 32, 1),
            opacity: 1,
            offset: 0.58,
          },
          {
            transform: position(toX, toY, 0.9),
            opacity: 1,
            offset: 0.85,
            easing: "ease-out",
          },
          { transform: impact, opacity: 1, offset: 1 },
        ],
        { duration: 890 },
      );
      void flight.finished.then(
        () => {
          land();
          icon.animate(
            [
              { transform: impact, opacity: 1 },
              { transform: position(toX, toY, 0.7), opacity: 0 },
            ],
            { duration: 150, easing: "ease-out" },
          );
          number.animate([{ scale: "1" }, { scale: "1.16" }, { scale: "1" }], {
            duration: 240,
            easing: "ease-out",
          });
        },
        () => {},
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      flight?.cancel();
    };
  }, [confirmedSend, sendPresentation]);
  const edit = (patch: Partial<typeof draft>) => {
    if (selected)
      setDrafts((old) => ({ ...old, [selected]: { ...draft, ...patch } }));
  };
  const open = (id: string) => {
    setShowWordLimitError(false);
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
    presentingSend ||
    (operation === "send" && (state.sendsRemainingToday ?? 0) <= 0) ||
    (action.kind === "uncertain" &&
      (!state.retryAllowed ||
        action.candidate?.candidateId !== selected ||
        action.operation !== operation));
  const wordsLeft =
    FRIEND_REQUEST_MAX_WORDS - countFriendRequestWords(draft.message);
  const submit = async (operation: "send" | "report") => {
    const before = state.owner.snapshot();
    if (!current || before.action.kind === "pending" || disabled(operation)) return;
    if (operation === "send" && wordsLeft < 0) {
      setShowWordLimitError(true);
      return;
    }
    const id = current.candidateId;
    const presentation =
      operation === "send"
        ? { candidateId: id, quota: before.sendsRemainingToday }
        : null;
    if (presentation) setSendPresentation(presentation);
    await state.owner.act(
      id,
      operation,
      operation === "send" ? draft.message : draft.reason,
      draft.details,
    );
    const result = state.owner.snapshot().action;
    if (result.candidate?.candidateId !== id || result.operation !== operation) {
      setSendPresentation((old) => (old === presentation ? null : old));
      return;
    }
    // A confirmed send closes from the animation effect, without waiting for status readback.
    if (presentation && result.kind === "saved") return;
    if (presentation)
      setSendPresentation((old) => (old === presentation ? null : old));
    if (["saved", "conflict", "changed"].includes(result.kind))
      setSelected((old) => (old === id ? null : old));
  };
  const canMore =
    state.servedIds.length < 8 &&
    (state.nextCursor !== null || state.hasUnservedCandidates);
  return (
    <main
      ref={root}
      tabIndex={-1}
      className="explore-screen h-full overflow-y-auto [overflow-wrap:anywhere]"
      onScroll={(e) => {
        const pane = e.currentTarget;
        if (
          canMore &&
          state.verified &&
          !state.checking &&
          !state.loading &&
          !state.pageBlocked &&
          pane.scrollTop > 0 &&
          pane.scrollHeight - pane.scrollTop - pane.clientHeight < 48
        )
          void state.owner.more();
      }}
    >
      <span
        ref={heart}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-[75] text-(--accent) opacity-0 drop-shadow-lg"
      >
        <HeartIcon size={56} weight="fill" />
      </span>
      <div className="explore-column">
        <header className="explore-header">
          <h1 className="text-[36px] leading-10 tracking-[-1px]">Explore.</h1>
          {state.ownCard?.showExploreRotation && remaining !== null && (
            <p className="mt-1 font-mono text-[11px] text-(--text-muted)">
              {remaining <= hour
                ? "New cards soon"
                : `New cards in ${Math.ceil(remaining / (24 * hour))}d`}
            </p>
          )}
          {state.revealed && (
            <div className="mt-3.5 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3.5">
              <div className="pl-1">
                <div
                  ref={counter}
                  className="w-fit text-[44px] leading-[48px] [font-family:var(--font-lz-heading)]"
                >
                  {displayedQuota ?? "…"}
                </div>
                <p className="text-[13px] font-bold">
                  {displayedQuota === 1
                    ? "Request left"
                    : "Requests left"}
                </p>
                {displayedQuota === 0 && reset && (
                  <p className="mt-2 font-mono text-[10px]">
                    {reset - now <= hour
                      ? "Next request soon"
                      : `Next request in ${Math.ceil((reset - now) / hour)}h`}
                  </p>
                )}
              </div>
              <button
                className="explore-pitch"
                disabled={!state.revealed}
                onClick={() => setOwn(true)}
              >
                <span className="font-mono text-[10px] leading-[14px] tracking-[1.4px] uppercase">
                  Your pitch
                </span>
                <span className="line-clamp-4 text-[15px] font-medium leading-[21px]">
                  {state.ownCard?.pitch ??
                    "Finish Friends onboarding to set your pitch."}
                </span>
              </button>
            </div>
          )}
        </header>
        <div className="space-y-4 py-5">
          {(state.error || state.pageError) && (
            <button
              className={button}
              disabled={state.checking}
              onClick={() => void state.owner.refresh()}
            >
              Try again
            </button>
          )}
          {state.error && <p role="alert">{state.error}</p>}
          {state.pageError && (
            <p role="alert">
              {state.pageError} Check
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
          {action.message && !confirmedSend && (
            <div
              role={action.kind === "saved" ? "status" : "alert"}
              className="space-y-3 rounded-xl border border-(--border-subtle) p-4"
            >
              <p>{action.message}</p>
              {action.href && (
                <Link href={action.href} className="underline">
                  {action.href.includes("requestId")
                    ? "View request"
                    : "Open chat"}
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
              {action.operation === "report" ? "report" : "request"}{" "}
              confirmation. Closing details will not cancel it.{" "}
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
              {state.loading && (
                <p role="status" className="text-center text-sm">
                  Loading Explore cards…
                </p>
              )}
              {!state.loading &&
                state.candidates.length === 0 &&
                !state.error &&
                !state.pageError && (
                  <section className="flex min-h-[220px] flex-col items-center justify-center gap-3.5 text-center">
                    <CompassIcon size={40} className="text-(--text-faint)" />
                    <h2 className="text-[22px] leading-7 tracking-[-0.4px]">
                      That&apos;s everyone for now.
                    </h2>
                    {state.ownCard?.showExploreRotation && <p className="max-w-[280px] text-sm leading-[21px] text-(--text-muted)">
                      New candidates roll in every couple of days. Check back
                      soon.
                    </p>}
                  </section>
                )}
              <section
                aria-label="People to discover"
                className="grid grid-cols-2 gap-3.5"
              >
                {state.candidates.map((c) => (
                  <button
                    key={c.candidateId}
                    className="explore-tile"
                    onClick={() => open(c.candidateId)}
                    aria-label={
                      "Open Explore card for " +
                      formatHandle(c.displayHandle)
                    }
                  >
                    <span className="explore-tile-pitch line-clamp-4">
                      {c.card.pitch}
                    </span>
                    <span className="mx-auto mt-auto rounded-full bg-(--accent) px-[18px] py-1.5 text-[13px] font-semibold text-(--accent-text)">
                      Open
                    </span>
                  </button>
                ))}
              </section>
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
            </>
          )}
        </div>
      </div>
      {(own || current) && state.revealed && (
        <DialogFrame
          title={
            own ? "Your pitch" : report ? "Report this person" : "Their card"
          }
          onClose={close}
          fallbackFocus={root}
        >
          {own ? (
            <div className="own-explore-pitch space-y-5">
              <p className="whitespace-pre-wrap text-[17px] leading-[25px]">
                {state.ownCard?.pitch ??
                  "Finish Friends onboarding to set your pitch."}
              </p>
              <Link
                className="inline-block rounded-full border border-current px-4 py-2"
                href="/onboarding/retake/friends?from=friends"
              >
                Retake questions
              </Link>
            </div>
          ) : (
            current && (
              <div className="space-y-4">
                {report ? (
                  <>
                    <p>Tell us what happened. The report is private.</p>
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
                    {state.sendsRemainingToday === 0 ? (
                      <p>
                        You&apos;ve used both requests for today. Check back
                        tomorrow.
                      </p>
                    ) : (
                      <>
                        <label className="block">
                          <span className="sr-only">Your opening message</span>
                          <textarea
                            placeholder="Say why you'd like to connect…"
                            aria-invalid={showWordLimitError}
                            className="mt-2 min-h-28 w-full rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3"
                            disabled={pending}
                            value={draft.message}
                            onChange={(e) => {
                              setShowWordLimitError(false);
                              edit({ message: e.target.value });
                            }}
                          />
                        </label>
                        <p className="text-sm">
                          {wordsLeft < 0
                            ? `${-wordsLeft} over the ${FRIEND_REQUEST_MAX_WORDS}-word limit`
                            : `${wordsLeft} words left`}
                        </p>
                        {showWordLimitError && (
                          <p role="alert">{FRIEND_REQUEST_WORD_LIMIT_ERROR}</p>
                        )}
                      </>
                    )}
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
                        Report
                      </button>
                      {state.sendsRemainingToday !== 0 && (
                        <button
                          className="rounded-full lz-primary px-5 py-3 font-semibold disabled:opacity-40"
                          disabled={
                            disabled("send") ||
                            !draft.message.trim()
                          }
                          onClick={() => void submit("send")}
                        >
                          {pending
                            ? "Sending…"
                            : action.kind === "uncertain"
                              ? "Send request again"
                              : "Send request"}
                        </button>
                      )}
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
