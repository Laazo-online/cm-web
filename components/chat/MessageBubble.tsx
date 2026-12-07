"use client";

import type { ChatMessage } from "@/hooks/useChat";
import { parseMessageContent, truncateForQuote } from "@/lib/chatReply";
import { LocalTime } from "./LocalTime";
import { IconReply } from "@/components/icons";

export function MessageBubble({
  message,
  isOwn,
  currentUserId,
  otherDisplayHandle,
  onReply,
  onRetry,
}: {
  message: ChatMessage;
  isOwn: boolean;
  currentUserId: string;
  otherDisplayHandle: string;
  onReply: () => void;
  onRetry: () => void;
}) {
  const { quote, text } = parseMessageContent(message.content);

  return (
    <div className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}>
      <div
        className={`group flex w-full items-center gap-2 ${isOwn ? "justify-end" : "justify-start"}`}
      >
        <button
          type="button"
          onClick={onReply}
          aria-label="Reply"
          className={`flex h-8.5 w-8.5 flex-none items-center justify-center rounded-full bg-(--fern-700) text-(--smoke) opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${
            isOwn ? "order-0" : "order-2"
          }`}
        >
          <IconReply size={16} />
        </button>
        <div
          className={`order-1 min-w-0 max-w-[min(80%,540px)] px-3.5 pt-2.5 pb-2 text-[15px] leading-normal ${
            isOwn
              ? "rounded-[18px_18px_5px_18px] bg-(--sand-500) text-(--fern-800)"
              : "rounded-[18px_18px_18px_5px] border border-(--border-subtle) bg-(--fern-700) text-(--sand-300)"
          }`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {quote && (
            <div
              className="mb-1.5 max-w-full rounded-md px-2.5 py-1.5"
              style={{
                borderLeft: `3px solid ${isOwn ? "rgba(44,51,45,.4)" : "var(--period)"}`,
                background: isOwn ? "rgba(44,51,45,.10)" : "var(--fern-600)",
              }}
            >
              <span
                className="block truncate text-[11px] font-bold"
                style={{
                  fontFamily: "var(--font-lz-mono)",
                  color: isOwn ? "rgba(44,51,45,.85)" : "var(--period)",
                }}
              >
                {quote.senderUserId === currentUserId
                  ? "you"
                  : otherDisplayHandle}
              </span>
              <span className="mt-0.5 block truncate text-[13px] opacity-80">
                {truncateForQuote(quote.text)}
              </span>
            </div>
          )}
          <p className="whitespace-pre-wrap wrap-break-word">{text}</p>
          <p
            className="mt-0.75 text-right text-[10px] leading-none"
            style={{
              fontFamily: "var(--font-lz-mono)",
              color: isOwn ? "rgba(44,51,45,.6)" : "var(--smoke-dim)",
            }}
          >
            <LocalTime value={message.createdAt} />
          </p>
        </div>
      </div>
      {message.status === "sending" && (
        <p role="status" className="mt-1 text-xs text-(--smoke-dim)">
          Sending…
        </p>
      )}
      {(message.status === "error" || message.status === "unconfirmed") && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 text-xs text-(--danger)"
        >
          {message.status === "unconfirmed"
            ? "Delivery unconfirmed · Retry same message"
            : `${message.error || "Message rejected"} · Retry`}
        </button>
      )}
    </div>
  );
}
