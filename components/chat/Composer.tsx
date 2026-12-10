"use client";

import { useRef, useState, type KeyboardEvent } from "react";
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
  onSend: (text: string) => Promise<boolean>;
  onTyping: () => void;
  onStopTyping: () => void;
  disabled?: boolean;
  footer?: string;
}) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const inFlight = useRef(false);
  const canSend = !submitting && !disabled && text.trim().length > 0 && text.length <= 2000;

  const submit = async () => {
    if (!canSend || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    input.current?.focus({ preventScroll: true });
    setText("");
    let sent = false;
    try {
      sent = await onSend(text);
    } finally {
      if (!sent) setText(draft => draft || text);
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      event.keyCode !== 229
    ) {
      event.preventDefault();
      if (!event.repeat) event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <div className="bg-(--bg) px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] sm:px-6 xl:px-[max(24px,calc((100%-800px)/2))]">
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
      <form className="flex items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}>
        <div className="flex min-w-0 flex-1 items-end gap-2.5 rounded-[28px] border border-(--border-strong) bg-(--surface-muted) py-1 pl-4.5 pr-1.5">
          <textarea
            aria-label="Message"
            enterKeyHint="send"
            ref={input}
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
            type="submit"
            onPointerDown={event => {
              if (document.activeElement === input.current) event.preventDefault();
            }}
            aria-busy={submitting}
            disabled={!canSend}
            aria-label="Send message"
            className={`flex h-11 w-11 flex-none items-center justify-center rounded-full transition-colors ${
              canSend
                ? "cursor-pointer bg-(--accent) text-(--accent-text)"
                : "bg-(--fern-600) text-(--smoke-dim)"
            }`}
          >
            <IconSend size={18} />
          </button>
        </div>
      </form>
      <div className="mt-1 flex items-center justify-center gap-2">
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
