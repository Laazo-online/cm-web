"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { createPortal } from "react-dom";
import { avatarForHandle, formatHandle } from "@/lib/avatars";
import { useFriendsBoardState } from "./FriendsBoardContext";
import { useFriendsReadState } from "@/hooks/useFriendsReadState";
import { parseMessageContent } from "@/lib/chatReply";
import type { FriendsViewer } from "./FriendsShell";
import { ConversationRow } from "@/components/chat/ConversationRow";
import {
  ConversationListHeading,
  ConversationListSection,
} from "@/components/chat/ConversationList";
import { ConversationEmptyState } from "@/components/chat/ConversationEmptyState";
import { IconDotsVertical } from "@/components/icons";
import { PitchExchange } from "./PitchExchange";
import { DialogFrame } from "@/components/chat/DialogFrame";
import { usePeerTyping } from "@/lib/peerTyping";
import { useLocalCalendar } from "@/components/chat/LocalTime";
import { reportReasons } from "@/lib/threadActionContracts";
import {
  type FriendsCard,
  type FriendAction,
  requestExpired,
} from "@/lib/friendsContracts";
const button =
  "rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40 focus-visible:outline-2";
function requestAge(iso: string) {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(minutes)) return "";
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : `${Math.floor(days / 7)}w`;
}
function FriendConversationRow({ id, viewer, ...props }: Omit<React.ComponentProps<typeof ConversationRow>, "href"> & { id: string; viewer: string }) {
  const typing = usePeerTyping("friends", id, viewer);
  return <ConversationRow {...props} href={`/friends/${id}`} typing={typing} />;
}
function RequestRow({ handle, createdAt, onOpen }: {
  handle?: string | null;
  createdAt: string;
  onOpen: () => void;
}) {
  const local = useLocalCalendar();
  const name = formatHandle(handle);
  return (
    <button type="button" onClick={onOpen} aria-label={`Open the friend request from ${name}`}
      className="flex w-full items-center gap-3 rounded-2xl border border-(--hairline-strong) bg-(--fern-900) p-4 text-left">
      <Image src={avatarForHandle(handle)} width={46} height={46} alt="" className="size-[46px] shrink-0 rounded-full" />
      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span className="truncate text-base font-semibold tracking-[-0.2px] text-(--text)">{name}</span>
        <span className="text-[13px] text-(--text-muted)">Wants to be friends &middot; <time dateTime={createdAt}>{local ? requestAge(createdAt) : "..."}</time></span>
      </span>
      <span className="shrink-0 rounded-full bg-(--accent) px-3.5 py-2 text-[13px] font-semibold text-(--accent-text)">Open DM</span>
    </button>
  );
}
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
  viewer,
  requestId,
  friendshipId,
}: {
  viewer: FriendsViewer;
  requestId?: string;
  friendshipId?: string;
}) {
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
  const state = useFriendsBoardState(),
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
  const item = state.verified ? (request ?? friendship) : undefined,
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
    const url = new URL(window.location.href);
    if (friendshipId && url.pathname === `/friends/${friendshipId}` && url.searchParams.has("profile")) {
      url.searchParams.delete("profile");
      window.history.replaceState(null, "", url);
    }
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
      className="lz-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pb-4 text-(--paper-dim) [overflow-wrap:anywhere]"
    >
      <ConversationListHeading>Friends.</ConversationListHeading>
      {state.data?.ownPitch === null && <p className="px-5">
        Your Friends card is hidden. <Link className="underline" href="/onboarding/retake/friends?from=friends">Edit your answers to publish it again.</Link>
      </p>}
      {state.error && (
        <button
          className="self-start px-5 pt-4 text-sm underline"
          disabled={state.loading}
          onClick={() => void state.owner.refresh()}
        >
          {state.loading ? "Refreshing Friends…" : "Refresh Friends"}
        </button>
      )}
      {state.error && (
        <p role="alert" className="px-5">
          {state.error}
        </p>
      )}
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
      {!state.data && !state.error && (
        <p role="status" className="m-auto py-6 text-sm">
          Loading Friends…
        </p>
      )}
      {state.data && (
        <>
          {state.data.pendingRequests.length > 0 && (
            <div className="mx-auto w-full max-w-[620px] pt-5">
              <ConversationListSection
                label="Requests"
                count={state.data.pendingRequests.length}
              >
                <div className="space-y-2 px-5">
                  {state.data.pendingRequests.map((request) => (
                    <RequestRow key={request.id} handle={request.sender?.displayHandle} createdAt={request.createdAt} onOpen={() => choose(request.id, true)} />
                  ))}
                </div>
              </ConversationListSection>
            </div>
          )}
          {state.data.matches.length > 0 ? (
            <div className="mx-auto w-full max-w-[620px] pt-5">
              <ConversationListSection
                label="Messages"
                count={state.data.matches.length}
              >
                {state.data.matches.map((m) => {
                  const handle =
                    m.otherParticipant?.displayHandle ?? "Anonymous friend";
                  const preview = m.latestMessage;
                  const unread = Boolean(
                    preview &&
                    preview.senderUserId !== subject &&
                    (!read[m.id] ||
                      Date.parse(preview.createdAt) > Date.parse(read[m.id])),
                  );
                  return (
                    <article key={m.id} className="flex min-w-0 items-center">
                      <FriendConversationRow
                        id={m.id} viewer={subject}
                        handle={handle}
                        snippet={
                          preview
                            ? parseMessageContent(preview.content).text
                            : (m.otherParticipant?.card.pitch ?? "")
                        }
                        time={
                          preview?.createdAt ?? m.lastMessageAt ?? m.createdAt
                        }
                        isUnread={unread}
                      />
                      <button
                        type="button"
                        className="mr-2 flex size-8 shrink-0 items-center justify-center rounded-lg hover:bg-(--surface)"
                        onClick={() => choose(m.id, false)}
                        aria-label={`View friendship with ${formatHandle(handle)}`}
                      >
                        <IconDotsVertical />
                      </button>
                    </article>
                  );
                })}
              </ConversationListSection>
            </div>
          ) : (
            state.data.pendingRequests.length === 0 && (
              <div className="my-auto px-6 py-6">
                <ConversationEmptyState
                  heading="No conversations yet."
                  body="Friend matches will start showing up here."
                />
              </div>
            )
          )}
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
      {item && selected && typeof document !== "undefined" && createPortal(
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
          hideTitle={!confirm}
          footer={request && !confirm ? (
            <div className="flex justify-end gap-5 text-[13px] font-medium">
              <button className="py-1 text-(--text-muted) disabled:opacity-40" disabled={disabled("report")} onClick={() => setConfirm("report")}>Report</button>
              <button className="py-1 text-(--danger) disabled:opacity-40" disabled={disabled("block")} onClick={() => setConfirm("block")}>Block</button>
            </div>
          ) : undefined}
          onClose={close}
        >
          <div className="space-y-4">
            {friendship && !confirm ? (
              <div className="flex flex-col items-center gap-2.5 text-center">
                <Image src={avatarForHandle(person?.displayHandle ?? "Anonymous friend")} alt="" width={64} height={64} className="rounded-full" />
                <h3 className="text-[22px] tracking-tight text-(--text)">{formatHandle(person?.displayHandle)}</h3>
              </div>
            ) : confirm ? (
              <p className="font-semibold text-(--sand-300)">{formatHandle(person?.displayHandle)}</p>
            ) : null}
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
                          ? (request ? "Report" : "Report & block")
                          : confirm === "block"
                            ? "Block them"
                            : confirm === "reject"
                              ? "Decline request"
                              : "End friendship"}
                  </button>
                </div>
              </>
            ) : (
              <>
                {request ? (
                  <>
                    <PitchExchange
                      pitchTitle="Your pitch"
                      pitch={state.data?.ownPitch?.pitch ??
                        state.data?.ownPitch?.questions?.map(q => `${q.questionText}\n${q.answerText}`).join("\n\n") ??
                        "Your card isn’t available right now."}
                      replyLabel="They replied"
                      reply={request.messageText ?? "No message."}
                    />
                    {person?.card && (
                      <details className="group">
                        <summary className="cursor-pointer list-none py-2 text-[13px] font-medium text-(--focus)">
                          <span className="group-open:hidden">Open their card ▼</span>
                          <span className="hidden group-open:inline">Hide their card ▲</span>
                        </summary>
                        <Card title="Their card" card={person.card} />
                      </details>
                    )}
                  </>
                ) : (
                  <section className="space-y-2 rounded-2xl border border-(--hairline) bg-(--bg) p-4">
                    <h4 className="font-mono text-[10px] uppercase tracking-[0.18em] text-(--text-muted)">Their pitch</h4>
                    <p className="whitespace-pre-wrap text-[15px] leading-[23px] text-(--text)">{person?.card?.pitch ?? "Their pitch isn’t available right now."}</p>
                  </section>
                )}
                <div className={request ? "grid grid-cols-2 gap-2.5" : "flex flex-wrap justify-center gap-x-5 gap-y-2"}>
                  {request ? (
                    <>
                      <button
                        className="rounded-full lz-primary py-3 font-semibold disabled:opacity-40"
                        disabled={disabled("accept") || requestExpired(request)}
                        onClick={() => void submit("accept")}
                      >
                        Accept
                      </button>
                      <button
                        className="rounded-full border border-(--danger)/30 bg-(--danger)/10 py-3 font-semibold text-(--danger) disabled:opacity-40"
                        disabled={disabled("reject")}
                        onClick={() => setConfirm("reject")}
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <button
                      className={`${button} w-full text-(--text)`}
                      disabled={disabled("unmatch")}
                      onClick={() => setConfirm("unmatch")}
                    >
                      Unmatch
                    </button>
                  )}
                  {!request && <>
                  <button
                    className="px-2 py-3 text-sm disabled:opacity-40"
                    disabled={disabled("report")}
                    onClick={() => setConfirm("report")}
                  >
                    Report
                  </button>
                  <button
                    className="px-2 py-3 text-sm text-(--danger) disabled:opacity-40"
                    disabled={disabled("block")}
                    onClick={() => setConfirm("block")}
                  >
                    Block
                  </button>
                  </>}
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
        </DialogFrame>,
        document.body,
      )}
    </main>
  );
}
