import type { ReactNode } from "react";

type ChatBubbleAlign = "start" | "end";
type ChatBubbleSize = "compact" | "comfortable";

const ALIGN_CLASSES: Record<ChatBubbleAlign, string> = {
  start:
    "self-start rounded-[16px_16px_16px_4px] bg-(--fern-600) text-(--sand-300)",
  end: "self-end rounded-[16px_16px_4px_16px] bg-(--sand-500) text-(--accent-text)",
};

const SIZE_CLASSES: Record<ChatBubbleSize, string> = {
  compact: "max-w-[80%] px-[13px] py-[10px] text-[14px] leading-[1.45]",
  comfortable: "max-w-[80%] px-[18px] py-[14px] text-[16px] leading-[1.5]",
};

interface ChatBubbleProps {
  children: ReactNode;
  align: ChatBubbleAlign;
  size?: ChatBubbleSize;
}

/** A single chat message bubble — reused in the hero phone mock and the anonymity card. */
export function ChatBubble({
  children,
  align,
  size = "compact",
}: ChatBubbleProps) {
  return (
    <div
      className={`${ALIGN_CLASSES[align]} ${SIZE_CLASSES[size]}`}
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      {children}
    </div>
  );
}
