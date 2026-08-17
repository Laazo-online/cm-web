"use client";

import { useState } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import { parseMessageContent, truncateForQuote } from "@/lib/chatReply";

export function MessageBubble({
  message,
  isOwn,
  onReply,
  onRetry,
}: {
  message: ChatMessage;
  isOwn: boolean;
  onReply: () => void;
  onRetry: () => void;
}) {
  const { quote, text } = parseMessageContent(message.content);
  // Touch browsers don't reliably synthesize :hover, so the Reply button
  // also needs a tap-to-toggle affordance — tapping the bubble content
  // (not the Reply button itself) flips this. Hover/focus-within is kept
  // for desktop/keyboard.
  const [showActions, setShowActions] = useState(false);
  const replyButtonClass = `text-xs text-(--paper-dim) ${
    showActions ? "inline" : "hidden group-hover:inline group-focus-within:inline"
  }`;

  return (
    <div
      className={`group flex flex-col px-4 py-1 ${isOwn ? "items-end" : "items-start"}`}
    >
      <div className="flex items-center gap-2">
        {!isOwn && (
          <button type="button" onClick={onReply} className={replyButtonClass}>
            Reply
          </button>
        )}
        <div
          onClick={() => setShowActions((prev) => !prev)}
          className={
            isOwn
              ? "max-w-[80%] cursor-pointer rounded-[16px_16px_4px_16px] bg-(--sand-500) px-[18px] py-[14px] text-[15px] leading-[1.5] text-(--fern-800)"
              : "max-w-[80%] cursor-pointer rounded-[16px_16px_16px_4px] bg-(--fern-600) px-[18px] py-[14px] text-[15px] leading-[1.5] text-(--sand-300)"
          }
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {quote && (
            <p className="mb-1 border-l-2 border-current pl-2 text-xs opacity-70">
              {truncateForQuote(quote.text)}
            </p>
          )}
          {text}
        </div>
        {isOwn && (
          <button type="button" onClick={onReply} className={replyButtonClass}>
            Reply
          </button>
        )}
      </div>
      {message.status === "error" && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 text-xs text-(--danger)"
        >
          Didn’t send · Tap to retry
        </button>
      )}
    </div>
  );
}
