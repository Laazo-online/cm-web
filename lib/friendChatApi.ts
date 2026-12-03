import type { Message, MessagePage } from "./chatApi";
import { friendsRequest, FriendsApiError } from "./friendsApi";
import {
  isFriendId,
  validFriendsCard,
  type FriendsCard,
  type FriendMessage,
} from "./friendsContracts";
export interface FriendPitch {
  displayHandle: string | null;
  card?: FriendsCard;
  ownCard?: FriendsCard | null;
  openingMessage?: FriendMessage | null;
}
export function validFriendMessage(
  value: unknown,
  id: string,
): value is FriendMessage & { clientMessageId?: string | null } {
  if (!value || typeof value !== "object") return false;
  const m = value as FriendMessage & { clientMessageId?: unknown };
  return (
    isFriendId(m.id) &&
    m.friendMatchId === id &&
    isFriendId(m.senderUserId) &&
    typeof m.content === "string" &&
    typeof m.createdAt === "string" &&
    Number.isFinite(Date.parse(m.createdAt)) &&
    (m.clientMessageId == null || typeof m.clientMessageId === "string")
  );
}
export function normalizeFriendPage(value: unknown, id: string): MessagePage {
  const p = value as {
    messages?: unknown;
    nextCursor?: unknown;
    hasMore?: unknown;
  } | null;
  if (
    !p ||
    !Array.isArray(p.messages) ||
    !p.messages.every((m) => validFriendMessage(m, id)) ||
    (p.nextCursor != null && typeof p.nextCursor !== "string") ||
    (p.hasMore !== undefined && typeof p.hasMore !== "boolean")
  )
    throw new FriendsApiError(
      "Could not verify Friends message history. Please retry.",
      502,
    );
  return {
    messages: p.messages.map((m) => ({
      id: m.id,
      matchId: id,
      senderUserId: m.senderUserId,
      content: m.content,
      createdAt: m.createdAt,
      ...(m.clientMessageId ? { clientMessageId: m.clientMessageId } : {}),
    })) as Message[],
    nextCursor: p.nextCursor as string | null | undefined,
    hasMore: p.hasMore as boolean | undefined,
  };
}
export function validFriendPitch(
  value: unknown,
  id: string,
): value is FriendPitch | null {
  if (value === null) return true;
  if (!value || typeof value !== "object") return false;
  const p = value as FriendPitch;
  return (
    (p.displayHandle === null || typeof p.displayHandle === "string") &&
    (p.card === undefined || validFriendsCard(p.card)) &&
    (p.ownCard == null || validFriendsCard(p.ownCard)) &&
    (p.openingMessage == null || validFriendMessage(p.openingMessage, id))
  );
}
export async function getFriendMessages(
  subject: string,
  id: string,
  opts: { since?: string; cursor?: string } = {},
) {
  const q = new URLSearchParams();
  if (opts.since) q.set("since", opts.since);
  else if (opts.cursor) q.set("cursor", opts.cursor);
  return normalizeFriendPage(
    await friendsRequest(
      subject,
      `friend-matches/${id}/messages${q.size ? "?" + q : ""}`,
    ),
    id,
  );
}
export async function getFriendPitch(subject: string, id: string) {
  const value = await friendsRequest(subject, `friend-matches/${id}/pitch`);
  if (!validFriendPitch(value, id))
    throw new FriendsApiError(
      "Could not verify the Friends profile. Please retry.",
      502,
    );
  return value;
}
