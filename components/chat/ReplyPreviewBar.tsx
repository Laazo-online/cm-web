"use client";

import { parseMessageContent, truncateForQuote } from "@/lib/chatReply";
import { IconReply, IconX } from "@/components/icons";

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
    <div
      className="mb-2.5 flex items-center gap-3 rounded-lg bg-(--fern-700) px-3.5 py-2.5"
      style={{ borderLeft: "3px solid var(--period)" }}
    >
      <IconReply size={18} className="flex-none text-(--period)" />
      <div className="min-w-0 flex-1">
        <p
          className="text-xs font-bold text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-mono)" }}
        >
          Replying to {senderLabel}
        </p>
        <p
          className="mt-px truncate text-[13px] text-(--smoke)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {truncateForQuote(text)}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cancel reply"
        className="flex h-7.5 w-7.5 flex-none items-center justify-center rounded-full text-(--smoke) transition-colors hover:bg-(--fern-600) hover:text-(--sand-300)"
      >
        <IconX size={16} />
      </button>
    </div>
  );
}
