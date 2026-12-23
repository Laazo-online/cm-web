import { sessionJson } from "./authLifecycle";
import {
  countFriendRequestWords,
  FRIEND_REQUEST_MAX_WORDS,
  FRIEND_REQUEST_WORD_LIMIT_ERROR,
  friendBody,
  isFriendId,
  type FriendAction,
  friendErrorFields,
} from "./friendsContracts";
export class FriendsApiError extends Error {
  constructor(
    message: string,
    public status = 0,
    public code?: string,
    public details?: {
      action: "view_request" | "open_chat" | null;
      friendMatchId?: string;
    },
  ) {
    super(message);
  }
  get uncertain() {
    return this.status === 0 || this.status >= 500 || this.status === 408;
  }
}
async function request(
  subject: string,
  path: string,
  method = "GET",
  body?: unknown,
) {
  try {
    const { response, json } = await sessionJson("/api/cm/" + path, {
      method,
      headers: {
        "content-type": "application/json",
        "x-friends-subject": subject,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok || json?.success !== true) {
      const fields = friendErrorFields(json?.code, json?.details);
      throw new FriendsApiError(
        typeof json?.error === "string"
          ? json.error
          : "Could not verify the Friends response.",
        response.ok ? 502 : response.status,
        fields.code,
        fields.details,
      );
    }
    return json.data as unknown;
  } catch (error) {
    if (error instanceof FriendsApiError) throw error;
    throw new FriendsApiError(
      "The Friends request could not be confirmed. Refresh before retrying.",
    );
  }
}
export const getFriends = (subject: string) =>
  request(subject, "friend-matches");
export { request as friendsRequest };
export function changeFriendship(
  subject: string,
  id: string,
  kind: FriendAction,
  reason?: string,
  details?: string,
) {
  if (!isFriendId(id)) throw new FriendsApiError("Invalid friendship.", 400);
  return request(
    subject,
    `friend-matches/${id}/${kind}`,
    "POST",
    friendBody(kind, reason, details),
  );
}
export async function sendFriendRequest(
  subject: string,
  recipientId: string,
  messageText: string,
) {
  const text = messageText.trim();
  if (!isFriendId(recipientId) || recipientId === subject || !text)
    throw new FriendsApiError(
      "Choose a recipient and write an opening message.",
      400,
    );
  if (countFriendRequestWords(text) > FRIEND_REQUEST_MAX_WORDS)
    throw new FriendsApiError(
      FRIEND_REQUEST_WORD_LIMIT_ERROR,
      400,
      "MESSAGE_TOO_LONG",
    );
  const value = (await request(subject, "friend-matches", "POST", {
    recipientId,
    messageText: text,
  })) as {
    id?: unknown;
    recipientId?: unknown;
    status?: unknown;
    createdAt?: unknown;
  } | null;
  if (
    !value ||
    !isFriendId(value.id) ||
    value.recipientId !== recipientId ||
    value.status !== "pending" ||
    typeof value.createdAt !== "string" ||
    !Number.isFinite(Date.parse(value.createdAt))
  )
    throw new FriendsApiError(
      "The friend request could not be confirmed.",
      502,
    );
  return value;
}
