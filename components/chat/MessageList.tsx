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

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (isFirstRenderRef.current) {
      el.scrollTop = el.scrollHeight;
      isFirstRenderRef.current = false;
    }
  }, [messages.length]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || loadingOlder || !nextCursor) return;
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
