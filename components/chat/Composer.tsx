"use client";

import { useState, type KeyboardEvent } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import { ReplyPreviewBar } from "./ReplyPreviewBar";

export function Composer({
  replyTo,
  currentUserId,
  otherDisplayHandle,
  onCancelReply,
  onSend,
  onTyping,
}: {
  replyTo: ChatMessage | null;
  currentUserId: string;
  otherDisplayHandle: string;
  onCancelReply: () => void;
  onSend: (text: string) => void;
  onTyping: () => void;
}) {
  const [text, setText] = useState("");

  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter-to-send only at desktop widths — mobile keyboards don't carry
    // the same modifier-friendly Enter convention. See design doc's Chat
    // thread pane section.
    if (event.key === "Enter" && !event.shiftKey && window.innerWidth >= 1024) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-(--border-subtle) pb-3 pt-2">
      {replyTo && (
        <ReplyPreviewBar
          senderLabel={
            replyTo.senderUserId === currentUserId ? "yourself" : otherDisplayHandle
          }
          content={replyTo.content}
          onDismiss={onCancelReply}
        />
      )}
      <div className="flex items-end gap-2 px-4">
        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onTyping();
          }}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Message…"
          className="max-h-32 flex-1 resize-none rounded-xl bg-(--fern-700) px-4 py-3 text-sm text-(--sand-300) outline-none placeholder:text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={!text.trim()}
          className="flex-none rounded-full bg-(--sand-500) px-4 py-3 text-sm font-semibold text-(--fern-800) disabled:opacity-40"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
