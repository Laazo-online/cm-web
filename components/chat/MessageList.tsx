"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import type { PitchCardData } from "@/lib/chatApi";
import { formatDateDivider, isSameCalendarDay } from "@/lib/chatTime";
import { MessageBubble } from "./MessageBubble";
import { PitchCard } from "./PitchCard";

const BOUNCE_DELAYS_MS = [0, 150, 300];

function TypingBubble() {
  return (
    <div className="mt-1 flex justify-start">
      <div className="inline-flex items-center gap-1.25 rounded-[16px_16px_16px_5px] border border-(--border-subtle) bg-(--fern-700) px-4 py-3.5">
        {BOUNCE_DELAYS_MS.map((delay) => (
          <span
            key={delay}
            className="h-1.75 w-1.75 rounded-full bg-(--smoke)"
            style={{ animation: "lz-bounce 1.2s infinite", animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
    </div>
  );
}

export function MessageList({
  messages,
  pitchCard,
  currentUserId,
  otherDisplayHandle,
  nextCursor,
  loadingOlder,
  otherTyping,
  onLoadOlder,
  onReply,
  onRetry,
}: {
  messages: ChatMessage[];
  pitchCard: PitchCardData | null;
  currentUserId: string;
  otherDisplayHandle: string;
  nextCursor: string | null;
  loadingOlder: boolean;
  otherTyping: boolean;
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

  // Typing indicator appended at the bottom also warrants a scroll if the
  // reader is already near the bottom, same rule as a real message.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || isFirstRenderRef.current) return;
    if (otherTyping && isNearBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [otherTyping]);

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
      className="lz-scrollbar h-full overflow-y-auto px-[clamp(22px,7vw,120px)] py-6.5"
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
      <div className="flex flex-col gap-2.5">
        {messages.map((message, index) => {
          const prev = messages[index - 1] ?? null;
          const showDateDivider =
            prev === null || !isSameCalendarDay(prev.createdAt, message.createdAt);

          return (
            <div key={message.id}>
              {showDateDivider && (
                <div className="mb-3 flex justify-center">
                  <span
                    className="whitespace-nowrap rounded-full border border-(--border-subtle) bg-(--fern-800) px-3.5 py-1.25 text-[11px] uppercase tracking-widest text-(--smoke-dim)"
                    style={{ fontFamily: "var(--font-lz-mono)" }}
                  >
                    {formatDateDivider(message.createdAt)}
                  </span>
                </div>
              )}
              <MessageBubble
                message={message}
                isOwn={message.senderUserId === currentUserId}
                currentUserId={currentUserId}
                otherDisplayHandle={otherDisplayHandle}
                onReply={() => onReply(message)}
                onRetry={() => onRetry(message.id)}
              />
            </div>
          );
        })}
        {otherTyping && <TypingBubble />}
      </div>
    </div>
  );
}
