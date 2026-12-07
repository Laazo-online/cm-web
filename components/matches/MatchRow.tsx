"use client";

import { ConversationRow } from "../chat/ConversationRow";
import type { MatchListItem, MatchPreview } from "@/lib/matchesApi";
import { parseMessageContent } from "@/lib/chatReply";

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
    : preview
      ? parseMessageContent(preview.content).text
      : (match.otherParticipant?.pitch ?? "");
  const time = preview?.createdAt ?? match.createdAt;

  return (
    <ConversationRow
      href={`/matches/${match.id}`}
      handle={handle}
      snippet={snippet}
      time={time}
      isUnread={isUnread}
      onOpen={onOpen}
      label={match.source === "event" ? "Weekly event" : undefined}
    />
  );
}
