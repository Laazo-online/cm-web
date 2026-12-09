"use client";

import { TypingDots } from "./TypingDots";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LocalTime } from "./LocalTime";
import { avatarForHandle, formatHandle } from "@/lib/avatars";

export function ConversationRow({
  href,
  handle,
  snippet,
  previewIsMine = false,
  time,
  isUnread,
  onOpen,
  weeklyEvent = false,
  typing = false,
}: {
  href: string;
  handle: string;
  snippet: string;
  previewIsMine?: boolean;
  time: string;
  isUnread: boolean;
  onOpen?: () => void;
  weeklyEvent?: boolean;
  typing?: boolean;
}) {
  const isActive = usePathname() === href;
  return (
    <Link
      href={href}
      onClick={onOpen}
      aria-current={isActive ? "page" : undefined}
      className={`mx-4 mb-2.5 flex min-w-0 items-center gap-3.5 rounded-[22px] bg-(--surface-inset) p-4 transition-[background-color,transform] hover:bg-(--surface) focus-visible:outline-2 focus-visible:outline-(--focus) active:scale-[0.98] ${weeklyEvent ? "border-[1.5px] border-(--gold-500)" : "border border-(--hairline-strong)"} ${isActive ? "ring-1 ring-inset ring-(--hairline-strong)" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={avatarForHandle(handle)}
        alt=""
        className="h-[52px] w-[52px] flex-none rounded-full object-cover"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="truncate text-base font-semibold tracking-[-0.2px] text-(--sand-300)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {formatHandle(handle)}
            </span>
            {weeklyEvent && (
              <span className="shrink-0 rounded-md border border-(--gold-500) px-[5px] py-px font-mono text-[9px] tracking-[0.8px] text-(--gold-500)">
                WEEKLY
              </span>
            )}
          </div>
        </div>
        <div className="mt-[3px] flex items-center justify-between gap-2">
          <span
            className={`min-w-0 flex-1 truncate text-sm ${
              isUnread ? "font-medium text-(--sand-300)" : "text-(--text-muted)"
            }`}
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {typing ? <span className="inline-flex items-center gap-[7px] font-medium text-(--focus)"><TypingDots preview />typing</span> : snippet ? (previewIsMine ? `You: ${snippet}` : snippet) : <i>Say the first thing</i>}
          </span>
          <span
            className={`flex-none text-[10px] tracking-[0.4px] ${isUnread ? "text-(--focus)" : "text-(--text-muted)"}`}
            style={{ fontFamily: "var(--font-lz-mono)" }}
          >
            <LocalTime value={time} kind="row" />
          </span>
        </div>
      </div>
      {isUnread && (
        <span
          aria-label="Unread messages"
          className="size-2 flex-none rounded-full bg-(--sand-500)"
        />
      )}
    </Link>
  );
}
