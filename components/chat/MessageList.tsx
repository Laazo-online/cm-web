"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import type { PitchCardData } from "@/lib/chatApi";
import { MessageBubble } from "./MessageBubble";
import { PitchCard } from "./PitchCard";

export function MessageList({
  messages,
  pitchCard,
  currentUserId,
  nextCursor,
  loadingOlder,
  onLoadOlder,
  onReply,
  onRetry,
}: {
  messages: ChatMessage[];
  pitchCard: PitchCardData | null;
  currentUserId: string;
  nextCursor: string | null;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onReply: (message: ChatMessage) => void;
  onRetry: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isFirstRenderRef = useRef(true);
  // Kept in sync on every scroll event (not recomputed after a new message
  // renders), so it always reflects "was the user near the bottom right
  // before this update" — deliberately scrolled-up readers don't get
  // yanked back down by an incoming message.
  const isNearBottomRef = useRef(true);
  const lastMessageIdRef = useRef<string | null>(
    messages.length > 0 ? messages[messages.length - 1].id : null,
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (isFirstRenderRef.current) {
      el.scrollTop = el.scrollHeight;
      isFirstRenderRef.current = false;
      lastMessageIdRef.current = messages[messages.length - 1]?.id ?? null;
      return;
    }

    // A "load older" prepend changes messages.length but leaves the newest
    // (last) message unchanged, so it never yanks the viewport to the
    // bottom — only a genuine append (sent or received message) does.
    const newestId = messages[messages.length - 1]?.id ?? null;
    const appended = newestId !== lastMessageIdRef.current;
    lastMessageIdRef.current = newestId;

    if (appended && isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    isNearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    if (loadingOlder || !nextCursor) return;
    if (el.scrollTop < 80) onLoadOlder();
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="h-full overflow-y-auto py-2"
    >
      {loadingOlder && (
        <p
          className="py-2 text-center text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Loading…
        </p>
      )}
      {pitchCard && <PitchCard pitch={pitchCard} />}
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          message={message}
          isOwn={message.senderUserId === currentUserId}
          onReply={() => onReply(message)}
          onRetry={() => onRetry(message.id)}
        />
      ))}
    </div>
  );
}
