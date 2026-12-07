"use client";

import { useState } from "react";
import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";
import { avatarForHandle } from "@/lib/avatars";
import {
  IconDotsVertical,
  IconEyeClosed,
  IconSparkle,
} from "@/components/icons";
import { OverflowMenu } from "./OverflowMenu";
import type { ModerationAction } from "@/lib/threadActions";

export function ChatHeader({
  displayHandle,
  backHref,
  revealed,
  onOpenReveal,
  onChooseAction,
  actionBusy,
}: {
  displayHandle: string;
  backHref?: "/matches" | "/weekly-event";
  revealed: boolean;
  onOpenReveal: () => void;
  onChooseAction: (kind: ModerationAction) => void;
  actionBusy: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 sm:gap-3.5 border-b border-(--border-strong) bg-(--fern-800) px-3 py-2.5 lg:px-5.5">
      <BackToMatchesLink href={backHref} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={avatarForHandle(displayHandle)}
        alt=""
        className="h-10 w-10 flex-none rounded-full object-cover"
      />
      <div className="min-w-0 flex-1">
        <div
          className="truncate text-base font-semibold text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {displayHandle}
        </div>
        {!revealed && (
          <div className="mt-0.5 flex items-center gap-1.5">
            <IconEyeClosed size={13} className="text-(--period)" />
            <span
              className="text-xs text-(--smoke)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              still anonymous
            </span>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={onOpenReveal}
        className="flex h-10 flex-none items-center justify-center gap-2 rounded-full border border-(--border-strong) bg-transparent px-3 text-[13px] font-semibold text-(--sand-300) transition-colors hover:bg-(--fern-600) hover:border-(--sand-400)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        <IconSparkle size={16} className="text-(--period)" />
        <span className="sr-only sm:not-sr-only">Reveal</span>
      </button>
      <div className="relative flex-none">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="More options"
          className="flex h-10.5 w-10.5 items-center justify-center rounded-full text-(--smoke) transition-colors hover:bg-(--fern-600) hover:text-(--sand-300)"
        >
          <IconDotsVertical size={18} />
        </button>
        {menuOpen && (
          <OverflowMenu
            disabled={actionBusy}
            onChoose={(kind) => {
              onChooseAction(kind);
              setMenuOpen(false);
            }}
            onClose={() => setMenuOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
