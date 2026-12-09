"use client";

import { usePeerTyping } from "@/lib/peerTyping";
import { ConversationRow } from "../chat/ConversationRow";
import type { MatchListItem, MatchPreview } from "@/lib/matchesApi";
import { parseMessageContent } from "@/lib/chatReply";

export function MatchRow({
  match,
  preview,
  viewer,
  isUnread,
  onOpen,
}: {
  match: MatchListItem;
  preview?: MatchPreview;
  viewer: string;
  isUnread: boolean;
  onOpen: () => void;
}) {
  const isTyping = usePeerTyping("dating", match.id, viewer);
  const handle = match.otherParticipant?.displayHandle ?? "…";
  const snippet = preview
      ? parseMessageContent(preview.content).text
      : "";
  const time = preview?.createdAt ?? match.createdAt;

  return (
    <ConversationRow
      href={`/matches/${match.id}`}
      handle={handle}
      typing={isTyping}
      previewIsMine={preview?.senderUserId === viewer}
      snippet={snippet}
      time={time}
      isUnread={isUnread}
      onOpen={onOpen}
      weeklyEvent={match.source === "event"}
    />
  );
}
