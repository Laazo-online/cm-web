"use client";

import { parseMessageContent, truncateForQuote } from "@/lib/chatReply";

export function ReplyPreviewBar({
  senderLabel,
  content,
  onDismiss,
}: {
  senderLabel: string;
  content: string;
  onDismiss: () => void;
}) {
  const { text } = parseMessageContent(content);
  return (
    <div className="mx-4 mb-2 flex items-start gap-2 rounded-lg border-l-2 border-(--sand-500) bg-(--fern-700) px-3 py-2">
      <div className="min-w-0 flex-1">
        <p
          className="text-xs font-semibold text-(--sand-400)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Replying to {senderLabel}
        </p>
        <p
          className="truncate text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {truncateForQuote(text)}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cancel reply"
        className="flex-none text-(--paper-dim)"
      >
        ×
      </button>
    </div>
  );
}
