"use client";

import { useState } from "react";
import { useChat } from "@/hooks/useChat";
import { useReveal } from "@/hooks/useReveal";
import { useCurrentUser } from "@/components/matches/CurrentUserContext";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import { RevealModal } from "./RevealModal";
import type { Message, PitchCardData, RevealStatus } from "@/lib/chatApi";

export function ChatThread({
  matchId,
  initialMessages,
  initialNextCursor,
  initialPitchCard,
  initialRevealStatus,
}: {
  matchId: string;
  initialMessages: Message[];
  initialNextCursor: string | null;
  initialPitchCard: PitchCardData | null;
  initialRevealStatus: RevealStatus;
}) {
  const me = useCurrentUser();
  const {
    messages,
    pitchCard,
    otherTyping,
    nextCursor,
    loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    replyTo,
    setReplyTo,
    notifyTyping,
    stopTyping,
    canSend,
    connectionError,
    syncError,
    syncing,
    historyError,
    sendError,
    reconnect,
    resync,
    markSeen,
    ended,
  } = useChat(matchId, me.id, {
    messages: initialMessages,
    nextCursor: initialNextCursor,
    pitchCard: initialPitchCard,
  });
  // Hoisted up from RevealModal so its socket listeners (photo:requested /
  // photo:revealed) run for the whole lifetime of the open thread, not just
  // while the modal happens to be open — otherwise an event that arrives
  // while it's closed is silently missed.
  const reveal = useReveal(matchId, initialRevealStatus);
  const [revealOpen, setRevealOpen] = useState(false);

  const displayHandle = pitchCard?.displayHandle ?? "…";

  return (
    <div className="flex h-full w-full flex-col">
      <ChatHeader
        matchId={matchId}
        displayHandle={displayHandle}
        revealed={reveal.status.revealed}
        onOpenReveal={() => setRevealOpen(true)}
      />
      {(connectionError || syncError || sendError || syncing) && (
        <div className="border-b border-(--border-subtle) px-5 py-3 text-sm text-(--paper-dim)">
          {connectionError && (
            <p role="status">
              {connectionError}{" "}
              {!ended && (
                <button className="underline" onClick={reconnect}>
                  Reconnect chat
                </button>
              )}
            </p>
          )}
          {syncError && (
            <p role="alert">
              Messages may be out of date: {syncError}{" "}
              <button className="underline" onClick={() => void resync()}>
                Retry message refresh
              </button>
            </p>
          )}
          {sendError && <p role="alert">{sendError}</p>}
          {syncing && <p role="status">Refreshing messages…</p>}
        </div>
      )}
      <div className="flex-1 overflow-hidden">
        <MessageList
          messages={messages}
          pitchCard={pitchCard}
          currentUserId={me.id}
          otherDisplayHandle={displayHandle}
          nextCursor={nextCursor}
          loadingOlder={loadingOlder}
          otherTyping={otherTyping}
          onLoadOlder={loadOlder}
          onReply={setReplyTo}
          onRetry={retryMessage}
          historyError={historyError}
          onSeen={markSeen}
        />
      </div>
      <Composer
        replyTo={replyTo}
        currentUserId={me.id}
        otherDisplayHandle={displayHandle}
        onCancelReply={() => setReplyTo(null)}
        onSend={sendMessage}
        onTyping={notifyTyping}
        onStopTyping={stopTyping}
        disabled={!canSend}
      />
      {revealOpen && (
        <RevealModal
          status={reveal.status}
          photos={reveal.photos}
          loadingPhotos={reveal.loadingPhotos}
          error={reveal.error}
          requestReveal={reveal.requestReveal}
          onClose={() => setRevealOpen(false)}
        />
      )}
    </div>
  );
}
