"use client";

import { useState } from "react";
import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";
import { OverflowMenu } from "./OverflowMenu";

export function ChatHeader({
  matchId,
  displayHandle,
  onOpenReveal,
}: {
  matchId: string;
  displayHandle: string;
  onOpenReveal: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 border-b border-(--border-subtle) px-2 py-2">
      <BackToMatchesLink />
      <p
        className="flex-1 truncate px-2 text-sm text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {displayHandle}
      </p>
      <button
        type="button"
        onClick={onOpenReveal}
        aria-label="Photo reveal"
        className="flex-none px-2 text-(--paper-dim)"
      >
        ◎
      </button>
      <div className="relative flex-none">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="More options"
          className="px-2 text-(--paper-dim)"
        >
          ⋯
        </button>
        {menuOpen && (
          <OverflowMenu matchId={matchId} onClose={() => setMenuOpen(false)} />
        )}
      </div>
    </div>
  );
}
