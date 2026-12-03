"use client";

import { useState, type KeyboardEvent } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import { IconLock, IconSend } from "@/components/icons";
import { ReplyPreviewBar } from "./ReplyPreviewBar";

export function Composer({
  replyTo,
  currentUserId,
  otherDisplayHandle,
  onCancelReply,
  onSend,
  onTyping,
  onStopTyping,
  disabled = false,
  footer = "messages are encrypted · still anonymous, reveal when you both want to",
}: {
  replyTo: ChatMessage | null;
  currentUserId: string;
  otherDisplayHandle: string;
  onCancelReply: () => void;
  onSend: (text: string) => boolean;
  onTyping: () => void;
  onStopTyping: () => void;
  disabled?: boolean;
  footer?: string;
}) {
  const [text, setText] = useState("");
  const canSend = !disabled && text.trim().length > 0 && text.length <= 2000;

  const submit = () => {
    if (!canSend) return;
    if (onSend(text)) setText("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-(--border-subtle) bg-(--fern-900) px-[clamp(22px,7vw,120px)] pt-3.5 pb-5">
      {replyTo && (
        <ReplyPreviewBar
          senderLabel={
            replyTo.senderUserId === currentUserId
              ? "yourself"
              : otherDisplayHandle
          }
          content={replyTo.content}
          onDismiss={onCancelReply}
        />
      )}
      <div className="flex items-end gap-3">
        <div className="flex min-w-0 flex-1 items-end gap-2.5 rounded-3xl border border-(--border-subtle) bg-(--fern-700) py-1 pl-4.5 pr-1.5">
          <textarea
            aria-label="Message"
            maxLength={2000}
            onBlur={onStopTyping}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (event.target.value.trim()) onTyping();
              else onStopTyping();
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="say something…"
            className="max-h-32 min-w-0 flex-1 resize-none bg-transparent py-3 text-base text-(--sand-300) outline-none placeholder:text-(--smoke-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          />
          <button
            type="button"
            onClick={submit}
            disabled={!canSend}
            aria-label="Send message"
            className={`flex h-11 w-11 flex-none items-center justify-center rounded-full transition-colors ${
              canSend
                ? "bg-(--sand-500) text-(--fern-800)"
                : "bg-(--fern-600) text-(--smoke-dim)"
            }`}
          >
            <IconSend size={18} />
          </button>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-center gap-2">
        <IconLock size={13} className="text-(--smoke-dim)" />
        <span
          className="text-[11px] tracking-wide text-(--smoke-dim)"
          style={{ fontFamily: "var(--font-lz-mono)" }}
        >
          {footer}
        </span>
      </div>
    </div>
  );
}
