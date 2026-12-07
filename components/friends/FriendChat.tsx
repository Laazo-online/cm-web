"use client";
import Link from "next/link";
import Image from "next/image";
import { avatarForHandle } from "@/lib/avatars";
import { IconChevronLeft, IconDotsVertical } from "@/components/icons";
import { useFriendsViewer } from "./FriendsShell";
import { useFriendsBoardState } from "./FriendsBoardContext";
import { useFriendChat } from "@/hooks/useFriendChat";
import { MessageList } from "@/components/chat/MessageList";
import { Composer } from "@/components/chat/Composer";
import type { Friendship } from "@/lib/friendsContracts";
export function FriendChat({ id }: { id: string }) {
  const viewer = useFriendsViewer();
  if (!["active", "paused"].includes(viewer.status))
    return (
      <main className="p-6">
        <p role="alert">Your account is unavailable.</p>
        <Link href="/friends/account">Review your account</Link>
      </main>
    );
  return (
    <AvailableChat key={`${viewer.id}:${id}`} subject={viewer.id} id={id} />
  );
}
function AvailableChat({ subject, id }: { subject: string; id: string }) {
  const state = useFriendsBoardState(),
    match = state.data?.matches.find((m) => m.id === id);
  if (!match)
    return (
      <main className="mx-auto max-w-3xl space-y-4 p-6">
        <h1 className="text-2xl">Friends chat</h1>
        <p role={state.error ? "alert" : "status"}>
          {state.error ??
            (state.verified
              ? "This friendship is unavailable or is no longer accepted."
              : "Checking your friendship…")}
        </p>
        <button
          className="rounded-full border px-4 py-2 disabled:opacity-40"
          disabled={state.loading}
          onClick={() => void state.owner.refresh()}
        >
          Refresh friendship
        </button>
        <p>
          <Link href="/friends" className="underline">
            Return to Friends
          </Link>{" "}
          ·{" "}
          <Link href="/friends/account" className="underline">
            Your account
          </Link>
        </p>
      </main>
    );
  return (
    <Thread
      key={id}
      subject={subject}
      match={match}
      enabled={state.verified}
      error={state.error}
      refresh={state.owner.refresh}
      revoke={state.owner.revoke}
      invalidate={state.owner.invalidate}
    />
  );
}
function Thread({
  subject,
  match,
  enabled,
  error,
  refresh,
  revoke,
  invalidate,
}: {
  subject: string;
  match: Friendship;
  enabled: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  revoke: () => void;
  invalidate: () => void;
}) {
  const chat = useFriendChat(subject, match.id, enabled, revoke, invalidate),
    handle = match.otherParticipant?.displayHandle ?? "Anonymous friend";
  const opening = chat.pitch?.openingMessage,
    openedByMe = opening?.senderUserId === subject,
    card = opening
      ? openedByMe
        ? chat.pitch?.card
        : chat.pitch?.ownCard
      : chat.pitch?.card;
  const intro = (
    <section
      aria-label="How this friendship started"
      className="mb-6 space-y-3 rounded-2xl border border-(--border-subtle) bg-(--fern-800) p-5 [overflow-wrap:anywhere]"
    >
      <h2 className="text-lg text-(--sand-300)">How this friendship started</h2>
      {chat.pitchLoading && <p role="status">Loading Friends profile…</p>}
      {chat.pitchError && <p role="alert">{chat.pitchError}</p>}
      {card ? (
        <>
          <h3 className="font-semibold">
            {opening && !openedByMe
              ? "Your Friends profile"
              : "Their Friends profile"}
          </h3>
          <p className="whitespace-pre-wrap">{card.pitch}</p>
          {card.questions?.map((q) => (
            <div key={q.questionKey}>
              <p className="text-sm text-(--smoke)">{q.questionText}</p>
              <p className="whitespace-pre-wrap">{q.answerText}</p>
            </div>
          ))}
          {card.funFact && <p>{card.funFact}</p>}
        </>
      ) : (
        !chat.pitchLoading && <p>This profile card is unavailable.</p>
      )}
      {opening && (
        <div className="rounded-xl border border-(--border-subtle) p-3">
          <h3 className="font-semibold">
            {openedByMe ? "You replied" : "They replied"}
          </h3>
          <p className="whitespace-pre-wrap">{opening.content}</p>
          <button
            className="mt-2 underline"
            onClick={() =>
              chat.setReplyTo({ ...opening, matchId: match.id, status: "sent" })
            }
          >
            Reply to opening message
          </button>
        </div>
      )}
      <button
        className="underline disabled:opacity-40"
        disabled={chat.pitchLoading || !enabled}
        onClick={chat.refreshPitch}
      >
        Refresh Friends profile
      </button>
    </section>
  );
  return (
    <main className="flex h-full w-full min-w-0 flex-col bg-(--bg) text-(--paper-dim) [overflow-wrap:anywhere]">
      <header className="flex items-center gap-2 border-b border-(--border-strong) bg-(--fern-800) px-3 py-2.5 sm:gap-3.5 lg:px-5.5">
        <Link
          href="/friends"
          aria-label="Back to Friends"
          className="flex size-10 flex-none items-center justify-center rounded-full text-(--sand-300) lg:hidden"
        >
          <IconChevronLeft size={20} />
        </Link>
        <Image
          src={avatarForHandle(handle)}
          alt=""
          width={40}
          height={40}
          className="flex-none rounded-full object-cover"
        />
        <h1 className="min-w-0 flex-1 truncate font-sans text-base font-semibold text-(--sand-300)">
          {handle}
        </h1>
        <Link
          aria-label="Manage friendship"
          title="Manage friendship"
          className="flex size-10 flex-none items-center justify-center rounded-lg hover:bg-(--surface)"
          href={`/friends?friendshipId=${match.id}`}
        >
          <IconDotsVertical size={20} />
        </Link>
      </header>
      {(error ||
        chat.connectionError ||
        chat.syncError ||
        chat.sendError ||
        chat.syncing) && (
        <div className="space-y-1 border-b border-(--border-subtle) px-5 py-3 text-sm">
          {error && (
            <p role="alert">
              {error}{" "}
              <button className="underline" onClick={() => void refresh()}>
                Refresh friendship
              </button>
            </p>
          )}
          {chat.connectionError && (
            <p role="status">
              {chat.ended
                ? "This friendship is no longer active."
                : chat.connectionError}{" "}
              {!chat.ended && (
                <button className="underline" onClick={chat.reconnect}>
                  Reconnect chat
                </button>
              )}
            </p>
          )}
          {chat.syncError && (
            <p role="alert">
              Messages may be out of date: {chat.syncError}{" "}
              <button className="underline" onClick={() => void chat.resync()}>
                Retry message refresh
              </button>
            </p>
          )}
          {chat.sendError && <p role="alert">{chat.sendError}</p>}
          {chat.syncing && <p role="status">Refreshing messages…</p>}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">
        <MessageList
          messages={chat.messages}
          pitchCard={null}
          intro={intro}
          hiddenMessageId={opening?.id}
          currentUserId={subject}
          otherDisplayHandle={handle}
          nextCursor={chat.nextCursor}
          loadingOlder={chat.loadingOlder}
          otherTyping={chat.otherTyping}
          onLoadOlder={chat.loadOlder}
          onReply={chat.setReplyTo}
          onRetry={chat.retryMessage}
          historyError={chat.historyError}
          onSeen={chat.markSeen}
        />
      </div>
      <Composer
        replyTo={chat.replyTo}
        currentUserId={subject}
        otherDisplayHandle={handle}
        onCancelReply={() => chat.setReplyTo(null)}
        onSend={chat.sendMessage}
        onTyping={chat.notifyTyping}
        onStopTyping={chat.stopTyping}
        disabled={!chat.canSend}
        footer="Friends chat · messages are encrypted"
      />
    </main>
  );
}
