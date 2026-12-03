"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useFriendsBoard } from "@/hooks/useFriendsBoard";
import { useFriendsReadState } from "@/hooks/useFriendsReadState";
import { parseMessageContent } from "@/lib/chatReply";
import { useFriendsViewer } from "./FriendsShell";
import { DialogFrame } from "@/components/chat/DialogFrame";
import { LocalTime } from "@/components/chat/LocalTime";
import { reportReasons } from "@/lib/threadActionContracts";
import {
  type FriendsCard,
  type FriendAction,
  requestExpired,
} from "@/lib/friendsContracts";
const button =
  "rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40 focus-visible:outline-2";
function Card({
  card,
  title,
}: {
  card: FriendsCard | null | undefined;
  title: string;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-4">
      <h3 className="font-semibold text-(--sand-300)">{title}</h3>
      {card ? (
        <>
          <p className="whitespace-pre-wrap break-words">{card.pitch}</p>
          {card.questions?.map((q) => (
            <div key={q.questionKey}>
              <p className="text-sm text-(--smoke)">{q.questionText}</p>
              <p className="whitespace-pre-wrap break-words">{q.answerText}</p>
            </div>
          ))}
          {card.funFact && <p>{card.funFact}</p>}
        </>
      ) : (
        <p>This profile card is unavailable. Refresh Friends to check again.</p>
      )}
    </section>
  );
}
export function FriendsBoard({
  requestId,
  friendshipId,
}: {
  requestId?: string;
  friendshipId?: string;
}) {
  const viewer = useFriendsViewer();
  if (!["active", "paused"].includes(viewer.status))
    return (
      <main className="mx-auto max-w-3xl p-6">
        <p role="alert">Your account is unavailable.</p>
        <Link href="/friends/account" className="underline">
          Review your account
        </Link>
      </main>
    );
  return (
    <AvailableBoard
      key={viewer.id}
      subject={viewer.id}
      requestId={requestId}
      friendshipId={friendshipId}
    />
  );
}
function AvailableBoard({
  subject,
  requestId,
  friendshipId,
}: {
  subject: string;
  requestId?: string;
  friendshipId?: string;
}) {
  const state = useFriendsBoard(subject),
    [selected, setSelected] = useState<{ id: string; request: boolean } | null>(
      () =>
        requestId
          ? { id: requestId, request: true }
          : friendshipId
            ? { id: friendshipId, request: false }
            : null,
    ),
    [confirm, setConfirm] = useState<FriendAction | null>(null),
    [drafts, setDrafts] = useState<
      Record<string, { reason: string; details: string }>
    >({});
  const read = useFriendsReadState(subject);
  const reason = selected ? (drafts[selected.id]?.reason ?? "") : "";
  const details = selected ? (drafts[selected.id]?.details ?? "") : "";
  const setReason = (value: string) => {
    if (selected)
      setDrafts((old) => ({
        ...old,
        [selected.id]: { reason: value, details },
      }));
  };
  const setDetails = (value: string) => {
    if (selected)
      setDrafts((old) => ({
        ...old,
        [selected.id]: { reason, details: value },
      }));
  };
  const root = useRef<HTMLElement>(null),
    pending = state.action.kind === "pending",
    locked =
      !state.verified ||
      pending ||
      (state.action.kind === "uncertain" && !state.retryAllowed);
  const request = selected?.request
      ? state.data?.pendingRequests.find((r) => r.id === selected.id)
      : undefined,
    friendship =
      selected && !selected.request
        ? state.data?.matches.find((m) => m.id === selected.id)
        : undefined;
  const item = request ?? friendship,
    person = request?.sender ?? friendship?.otherParticipant,
    action = state.action;
  const disabled = (operation: FriendAction) =>
    locked ||
    (action.kind === "uncertain" &&
      (action.id !== selected?.id || action.operation !== operation));
  const choose = (id: string, isRequest: boolean) => {
    setSelected({ id, request: isRequest });
    setConfirm(
      action.id === id &&
        ["pending", "uncertain", "failed"].includes(action.kind) &&
        action.operation !== "accept"
        ? (action.operation ?? null)
        : null,
    );
  };
  const close = () => {
    setSelected(null);
    setConfirm(null);
  };
  const submit = async (kind: FriendAction) => {
    if (!selected) return;
    const id = selected.id;
    await state.owner.act(id, kind, reason, details);
    if (state.owner.snapshot().action.kind === "saved")
      setSelected((old) => (old?.id === id ? null : old));
  };
  return (
    <main
      ref={root}
      tabIndex={-1}
      className="mx-auto max-w-5xl space-y-6 p-5 [overflow-wrap:anywhere] sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-(--sand-300)">Your Friends</h1>
        <button
          className={button}
          disabled={state.loading}
          onClick={() => void state.owner.refresh()}
        >
          {state.loading ? "Refreshing Friends…" : "Refresh Friends"}
        </button>
      </div>
      {state.error && <p role="alert">{state.error}</p>}
      {state.restricted && (
        <p>
          Your Friends data is unavailable.{" "}
          <Link href="/friends/account" className="underline">
            Review your account or sign out
          </Link>
          .
        </p>
      )}
      {action.message && (
        <div
          role={action.kind === "saved" ? "status" : "alert"}
          className="space-y-2 rounded-xl border border-(--border-subtle) p-4"
        >
          <p>{action.message}</p>
          {action.kind === "uncertain" && (
            <button
              className={button}
              disabled={state.loading}
              onClick={() => void state.owner.refresh()}
            >
              Check current Friends state
            </button>
          )}
        </div>
      )}
      {pending && (
        <p role="status">
          Waiting for the {action.operation} action to finish. Closing details
          will not cancel it.
          <button
            className={button}
            onClick={() => {
              if (action.id)
                choose(
                  action.id,
                  !!state.data?.pendingRequests.some((r) => r.id === action.id),
                );
            }}
          >
            View action
          </button>
        </p>
      )}
      {!state.data && !state.error && <p role="status">Loading Friends…</p>}
      {state.data && (
        <>
          <section aria-labelledby="requests-heading" className="space-y-3">
            <h2 id="requests-heading" className="text-xl text-(--sand-300)">
              Incoming requests ({state.data.pendingRequests.length})
            </h2>
            {state.data.pendingRequests.length === 0 ? (
              <p>No incoming requests.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {state.data.pendingRequests.map((r) => (
                  <button
                    key={r.id}
                    className="rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-5 text-left"
                    onClick={() => choose(r.id, true)}
                    aria-label={
                      "Open request from " +
                      (r.sender?.displayHandle ?? "Anonymous friend")
                    }
                  >
                    <span className="block font-semibold text-(--sand-300)">
                      {r.sender?.displayHandle ?? "Anonymous friend"}
                    </span>
                    <span className="mt-2 block text-sm">
                      Wants to be friends ·{" "}
                      <LocalTime value={r.createdAt} kind="row" />
                    </span>
                    <span className="mt-3 block underline">Open request</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          <section aria-labelledby="friendships-heading" className="space-y-3">
            <h2 id="friendships-heading" className="text-xl text-(--sand-300)">
              Friendships ({state.data.matches.length})
            </h2>
            {state.data.matches.length === 0 ? (
              <p>No friendships yet. Incoming requests will appear above.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {state.data.matches.map((m) => (
                  <article
                    key={m.id}
                    className="min-w-0 rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-5 text-left"
                  >
                    <Link
                      href={`/friends/${m.id}`}
                      className="block"
                      aria-label={
                        "Chat with " +
                        (m.otherParticipant?.displayHandle ??
                          "Anonymous friend")
                      }
                    >
                      <span className="block font-semibold text-(--sand-300)">
                        {m.otherParticipant?.displayHandle ??
                          "Anonymous friend"}
                      </span>
                      <span className="mt-2 block truncate text-sm">
                        {(m.latestMessage
                          ? parseMessageContent(m.latestMessage.content).text
                          : undefined) ??
                          m.otherParticipant?.card.pitch ??
                          "View friendship"}
                      </span>
                      <span className="mt-2 block text-xs">
                        <LocalTime
                          value={m.lastMessageAt ?? m.createdAt}
                          kind="row"
                        />
                      </span>
                      {m.latestMessage &&
                        m.latestMessage.senderUserId !== subject &&
                        (!read[m.id] ||
                          Date.parse(m.latestMessage.createdAt) >
                            Date.parse(read[m.id])) && (
                          <span
                            aria-label="Unread messages"
                            className="mt-2 inline-block rounded-full bg-(--sand-300) px-2 py-1 text-xs text-(--fern-900)"
                          >
                            New message
                          </span>
                        )}
                    </Link>
                    <button
                      className="mt-3 underline"
                      onClick={() => choose(m.id, false)}
                      aria-label={
                        "View friendship with " +
                        (m.otherParticipant?.displayHandle ??
                          "Anonymous friend")
                      }
                    >
                      View friendship
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      {requestId &&
        state.verified &&
        !state.data?.pendingRequests.some((r) => r.id === requestId) && (
          <p role="status">That request is no longer pending.</p>
        )}
      {friendshipId &&
        state.verified &&
        !state.data?.matches.some((m) => m.id === friendshipId) && (
          <p role="status">That friendship is no longer available.</p>
        )}
      {item && selected && (
        <DialogFrame
          fallbackFocus={root}
          title={
            confirm === "report"
              ? "Report this person?"
              : confirm === "block"
                ? "Block this person?"
                : confirm === "unmatch"
                  ? "End this friendship?"
                  : confirm === "reject"
                    ? "Decline this request?"
                    : request
                      ? "Friend request"
                      : "Friendship details"
          }
          onClose={close}
        >
          <div className="space-y-4">
            <p className="font-semibold text-(--sand-300)">
              {person?.displayHandle ?? "Anonymous friend"}
            </p>
            {confirm ? (
              <>
                <p>
                  {confirm === "report"
                    ? "Your report is private. This also blocks the person and ends the request or friendship."
                    : confirm === "block"
                      ? "This ends the request or friendship and prevents future contact."
                      : confirm === "reject"
                        ? "Decline this incoming request?"
                        : "This ends the friendship for both of you."}
                </p>
                {confirm === "report" && (
                  <>
                    <fieldset disabled={pending} className="space-y-2">
                      <legend className="mb-2">
                        Why are you reporting this person?
                      </legend>
                      {reportReasons.map(([value, label]) => (
                        <label
                          className="flex gap-3 rounded-xl border border-(--border-subtle) p-3"
                          key={value}
                        >
                          <input
                            type="radio"
                            name="friend-report-reason"
                            checked={reason === value}
                            onChange={() => setReason(value)}
                          />
                          {label}
                        </label>
                      ))}
                    </fieldset>
                    {reason === "other" && (
                      <label className="block">
                        Additional details (optional)
                        <textarea
                          disabled={pending}
                          value={details}
                          onChange={(e) => setDetails(e.target.value)}
                          className="mt-2 min-h-28 w-full rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3"
                        />
                      </label>
                    )}
                  </>
                )}
                {action.id === selected.id && action.message && (
                  <p role="alert">{action.message}</p>
                )}
                {action.kind === "uncertain" && (
                  <button
                    className={button}
                    disabled={state.loading}
                    onClick={() => void state.owner.refresh()}
                  >
                    Check current Friends state
                  </button>
                )}
                <div className="flex flex-wrap gap-3">
                  <button
                    className={button}
                    disabled={pending}
                    onClick={() => setConfirm(null)}
                  >
                    Back
                  </button>
                  <button
                    className={button + " text-(--danger)"}
                    disabled={
                      disabled(confirm) || (confirm === "report" && !reason)
                    }
                    onClick={() => void submit(confirm)}
                  >
                    {pending
                      ? "Submitting…"
                      : action.kind === "uncertain"
                        ? "Send action again"
                        : confirm === "report"
                          ? "Submit report"
                          : confirm === "block"
                            ? "Block person"
                            : confirm === "reject"
                              ? "Decline request"
                              : "End friendship"}
                  </button>
                </div>
              </>
            ) : (
              <>
                {request && (
                  <>
                    <Card
                      title="The profile they replied to"
                      card={state.data?.ownPitch}
                    />
                    <section className="rounded-2xl border border-(--border-subtle) p-4">
                      <h3 className="mb-2 font-semibold text-(--sand-300)">
                        Their opening message
                      </h3>
                      <p className="whitespace-pre-wrap break-words">
                        {request.messageText ?? "No opening message available."}
                      </p>
                      <p className="mt-3 text-sm">
                        Incoming requests expire after 48 hours.
                      </p>
                    </section>
                  </>
                )}
                <Card
                  title={request ? "About them" : "Their Friends profile"}
                  card={person?.card}
                />
                {friendship?.latestMessage && (
                  <p className="whitespace-pre-wrap break-words">
                    {friendship.latestMessage.content}
                  </p>
                )}
                {friendship && (
                  <Link
                    href={`/friends/${friendship.id}`}
                    className="inline-block underline"
                  >
                    Open chat
                  </Link>
                )}
                <div className="flex flex-wrap gap-3">
                  {request ? (
                    <>
                      <button
                        className={button}
                        disabled={disabled("accept") || requestExpired(request)}
                        onClick={() => void submit("accept")}
                      >
                        Accept request
                      </button>
                      <button
                        className={button}
                        disabled={disabled("reject")}
                        onClick={() => setConfirm("reject")}
                      >
                        Decline request
                      </button>
                    </>
                  ) : (
                    <button
                      className={button}
                      disabled={disabled("unmatch")}
                      onClick={() => setConfirm("unmatch")}
                    >
                      End friendship
                    </button>
                  )}
                  <button
                    className={button}
                    disabled={disabled("block")}
                    onClick={() => setConfirm("block")}
                  >
                    Block
                  </button>
                  <button
                    className={button}
                    disabled={disabled("report")}
                    onClick={() => setConfirm("report")}
                  >
                    Report
                  </button>
                </div>
                {action.kind === "uncertain" && action.id === selected.id && (
                  <>
                    <p role="alert">{action.message}</p>
                    <button
                      className={button}
                      disabled={state.loading}
                      onClick={() => void state.owner.refresh()}
                    >
                      Check current Friends state
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </DialogFrame>
      )}
    </main>
  );
}
