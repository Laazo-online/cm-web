"use client";

import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";

export function ChatHeader({
  displayHandle,
  onOpenReveal,
}: {
  displayHandle: string;
  onOpenReveal: () => void;
}) {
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
    </div>
  );
}
