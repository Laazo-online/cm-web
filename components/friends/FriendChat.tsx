"use client";
import { usePeerTyping } from "@/lib/peerTyping";
import { ReturnLink } from "@/components/ReturnLink";
import Link from "next/link";
import Image from "next/image";
import { avatarForHandle, formatHandle } from "@/lib/avatars";
import { IconChevronLeft, IconDotsVertical } from "@/components/icons";
import { useFriendsViewer } from "./FriendsShell";
import { useFriendsBoardState } from "./FriendsBoardContext";
import { useFriendChat } from "@/hooks/useFriendChat";
import { MessageList } from "@/components/chat/MessageList";
import { PitchExchange } from "./PitchExchange";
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
function ClosedFriendChat() {
  return (
    <main className="grid h-full min-h-64 place-items-center px-6 py-10 text-center">
      <div className="max-w-sm">
        <h1 className="text-3xl text-(--sand-300)">This chat is closed</h1>
        <p className="mt-3 text-base text-(--paper-dim)">You can find your other conversations in Friends.</p>
        <ReturnLink href="/friends" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-(--accent) px-5 font-semibold text-(--accent-text)">
          <IconChevronLeft size={18} /> Back to Friends
        </ReturnLink>
      </div>
    </main>
  );
}
function AvailableChat({ subject, id }: { subject: string; id: string }) {
  const state = useFriendsBoardState(),
    match = state.data?.matches.find((m) => m.id === id);
  if (!match && state.verified && !state.error) return <ClosedFriendChat />;
  if (!match)
    return (
      <main className="mx-auto max-w-3xl space-y-4 p-6">
        <h1 className="text-2xl">Friends chat</h1>
        <p role={state.error ? "alert" : "status"}>
          {state.error ?? "Checking your friendship…"}
        </p>
        <button
          className="rounded-full border px-4 py-2 disabled:opacity-40"
          disabled={state.loading}
          onClick={() => void state.owner.refresh()}
        >
          Refresh friendship
        </button>
        <p>
          <ReturnLink href="/friends" className="underline">
            Return to Friends
          </ReturnLink>{" "}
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
      ownCard={state.data?.ownPitch ?? null}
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
  ownCard,
  enabled,
  error,
  refresh,
  revoke,
  invalidate,
}: {
  subject: string;
  match: Friendship;
  ownCard: import("@/lib/friendsContracts").FriendsCard | null;
  enabled: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  revoke: () => void;
  invalidate: () => void;
}) {
  const chat = useFriendChat(subject, match.id, enabled, revoke, invalidate, match.openingMessage === undefined),
    handle = match.otherParticipant?.displayHandle ?? "Anonymous friend",
    name = formatHandle(handle);
  const peerTyping = usePeerTyping("friends", match.id, subject);
  const opening = enabled && match.otherParticipant
      ? (match.openingMessage === undefined ? chat.pitch?.openingMessage : match.openingMessage)
      : null,
    openedByMe = opening?.senderUserId === subject,
    card = enabled && match.otherParticipant ? (openedByMe ? match.otherParticipant.card : ownCard) : null;
  const intro = (
    <section
      aria-label="How this friendship started"
      className="my-3.5"
    >
      {chat.pitchLoading && <p role="status">Loading Friends profile…</p>}
      {chat.pitchError && <p role="alert">{chat.pitchError}</p>}
      <PitchExchange
        pitchTitle={openedByMe ? "Their pitch" : "Your pitch"}
        pitch={card?.pitch ?? null}
        replyLabel={openedByMe ? "You replied" : "They replied"}
        reply={opening?.content ?? null}
        onReply={opening ? () => chat.setReplyTo({ ...opening, matchId: match.id, status: "sent" }) : undefined}
      />
    </section>
  );
  if (chat.ended) return <ClosedFriendChat />;
  return (
    <main className="flex h-full w-full min-w-0 flex-col bg-(--bg) text-(--paper-dim) [overflow-wrap:anywhere]">
      <header className="flex items-center gap-2 border-b border-(--border-strong) bg-(--fern-800) px-3 py-2.5 sm:gap-3.5 lg:px-5.5">
        <ReturnLink
          href="/friends"
          aria-label="Back to Friends"
          className="flex size-10 flex-none items-center justify-center rounded-full text-(--sand-300) lg:hidden"
        >
          <IconChevronLeft size={20} />
        </ReturnLink>
        <h1 className="min-w-0 flex-1">
          <Link
            href={`/friends/${match.id}?profile=1`}
            scroll={false}
            aria-label={`View profile for ${name}`}
            className="flex w-fit max-w-full items-center gap-3 rounded-lg font-sans text-base font-semibold text-(--sand-300)"
          >
            <Image src={avatarForHandle(handle)} alt="" width={40} height={40} className="flex-none rounded-full object-cover" />
            <span className="truncate">{name}</span>
          </Link>
        </h1>
        <Link
          aria-label="Manage friendship"
          title="Manage friendship"
          className="flex size-10 flex-none items-center justify-center rounded-lg hover:bg-(--surface)"
          href={`/friends/${match.id}?profile=1`}
          scroll={false}
        >
          <IconDotsVertical size={20} />
        </Link>
      </header>
      {(error ||
        chat.connectionError ||
        chat.syncError ||
        chat.sendError ||
        (chat.syncing && !chat.historyReady)) && (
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
          {chat.syncing && !chat.historyReady && <p role="status">Loading messages…</p>}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-hidden">
        <MessageList
          messages={chat.messages}
          pitchCard={null}
          intro={intro}
          hiddenMessageId={opening?.id}
          currentUserId={subject}
          otherDisplayHandle={name}
          nextCursor={chat.nextCursor}
          loadingOlder={chat.loadingOlder}
          otherTyping={chat.otherTyping || peerTyping}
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
        otherDisplayHandle={name}
        onCancelReply={() => chat.setReplyTo(null)}
        onSend={chat.sendMessage}
        onTyping={chat.notifyTyping}
        onStopTyping={chat.stopTyping}
        disabled={!enabled || chat.ended}
        footer="Friends chat · messages are encrypted"
      />
    </main>
  );
}
