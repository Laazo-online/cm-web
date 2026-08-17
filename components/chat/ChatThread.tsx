"use client";

import { useState } from "react";
import { useChat } from "@/hooks/useChat";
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
          matchId={matchId}
          initialStatus={initialRevealStatus}
          onClose={() => setRevealOpen(false)}
        />
      )}
    </div>
  );
}
