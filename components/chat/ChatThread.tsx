"use client";

import { useState } from "react";
import { useChat } from "@/hooks/useChat";
import { useReveal } from "@/hooks/useReveal";
import { useCurrentUser } from "@/components/matches/CurrentUserContext";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import { RevealModal } from "./RevealModal";
import { TypingIndicator } from "@/components/landing/TypingIndicator";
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
        onOpenReveal={() => setRevealOpen(true)}
      />
      <div className="flex-1 overflow-hidden">
        <MessageList
          messages={messages}
          pitchCard={pitchCard}
          currentUserId={me.id}
          nextCursor={nextCursor}
          loadingOlder={loadingOlder}
          onLoadOlder={loadOlder}
          onReply={setReplyTo}
          onRetry={retryMessage}
        />
      </div>
      {otherTyping && (
        <div className="px-4 pb-1">
          <TypingIndicator />
        </div>
      )}
      <Composer
        replyTo={replyTo}
        currentUserId={me.id}
        otherDisplayHandle={displayHandle}
        onCancelReply={() => setReplyTo(null)}
        onSend={sendMessage}
        onTyping={notifyTyping}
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
