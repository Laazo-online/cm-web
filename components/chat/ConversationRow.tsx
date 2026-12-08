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
  time,
  isUnread,
  onOpen,
  weeklyEvent = false,
  typing = false,
}: {
  href: string;
  handle: string;
  snippet: string;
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
      className={`mx-[10px] mb-0.5 flex min-w-0 flex-1 items-center gap-3 rounded-[14px] px-3 py-[11px] transition-colors ${
        isActive ? "bg-(--fern-700)" : "hover:bg-(--fern-700)/60"
      } ${weeklyEvent ? "border-[1.5px] border-(--gold-500) bg-(--surface-inset)" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={avatarForHandle(handle)}
        alt=""
        className="h-[50px] w-[50px] flex-none rounded-full object-cover"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="truncate text-[15px] font-bold text-(--sand-300)"
              style={{ fontFamily: "var(--font-lz-mono)" }}
            >
              {formatHandle(handle)}
            </span>
            {weeklyEvent && (
              <span className="shrink-0 rounded-md border border-(--gold-500) px-[5px] py-px font-mono text-[9px] tracking-[0.8px] text-(--gold-500)">
                WEEKLY
              </span>
            )}
          </div>
          <span
            className="flex-none text-[11px] text-(--smoke-dim)"
            style={{ fontFamily: "var(--font-lz-mono)" }}
          >
            <LocalTime value={time} kind="row" />
          </span>
        </div>
        <div className="mt-[3px] flex items-center justify-between gap-2">
          <span
            className={`min-w-0 flex-1 truncate text-[13px] ${
              isUnread ? "text-(--sand-300)" : "text-(--smoke)"
            }`}
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {typing ? <span className="inline-flex items-center gap-[7px] font-medium text-(--focus)"><TypingDots preview />typing</span> : snippet}
          </span>
          {isUnread && (
            <span
              aria-label="Unread messages"
              className="h-[9px] w-[9px] flex-none rounded-full bg-(--sand-500)"
            />
          )}
        </div>
      </div>
    </Link>
  );
}
