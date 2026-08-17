"use client";

import Link from "next/link";
import type { MatchListItem, MatchPreview } from "@/lib/matchesApi";

export function MatchRow({
  match,
  preview,
  isTyping,
  isUnread,
  onOpen,
}: {
  match: MatchListItem;
  preview?: MatchPreview;
  isTyping: boolean;
  isUnread: boolean;
  onOpen: () => void;
}) {
  const handle = match.otherParticipant?.displayHandle ?? "…";
  const snippet = isTyping
    ? "typing…"
    : (preview?.content ?? match.otherParticipant?.pitch ?? "");

  return (
    <Link
      href={`/matches/${match.id}`}
      onClick={onOpen}
      className="flex items-center gap-3 border-b border-(--border-subtle) px-4 py-3 hover:bg-(--fern-700)"
    >
      <div
        className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-(--fern-600) text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {handle.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-sm text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {handle}
        </p>
        <p
          className="truncate text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {snippet}
        </p>
      </div>
      {isUnread && (
        <span className="h-2 w-2 flex-none rounded-full bg-(--sand-500)" />
      )}
    </Link>
  );
}
