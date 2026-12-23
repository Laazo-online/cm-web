import { reportReasons } from "./threadActionContracts";
export const friendIdPattern =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const isFriendId = (value: unknown): value is string =>
  typeof value === "string" &&
  new RegExp(`^${friendIdPattern}$`, "i").test(value);
const date = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
const nullableText = (v: unknown) => v === null || typeof v === "string";
export interface FriendsCard {
  showExploreRotation?: boolean;
  pitch: string;
  questions?: {
    questionKey: string;
    questionText: string;
    answerText: string;
  }[];
  funFact?: string | null;
}
export interface FriendPerson {
  displayHandle: string | null;
  card: FriendsCard;
}
export interface FriendRequest {
  id: string;
  senderId: string;
  messageText: string | null;
  createdAt: string;
  sender: FriendPerson | null;
}
export interface FriendMessage {
  id: string;
  friendMatchId: string;
  senderUserId: string;
  content: string;
  createdAt: string;
}
export interface Friendship {
  id: string;
  status: "accepted";
  createdAt: string;
  lastMessageAt: string | null;
  otherParticipant: FriendPerson | null;
  latestMessage: {
    content: string;
    senderUserId: string;
    createdAt: string;
  } | null;
  openingMessage?: FriendMessage | null;
}
export interface FriendsList {
  matches: Friendship[];
  pendingRequests: FriendRequest[];
  ownPitch: FriendsCard | null;
}
export type FriendAction = "accept" | "reject" | "unmatch" | "block" | "report";
export function validFriendsCard(value: unknown): value is FriendsCard {
  if (!value || typeof value !== "object") return false;
  const c = value as FriendsCard,
    keys = new Set<string>();
  return (
    typeof c.pitch === "string" &&
    (c.funFact === undefined || nullableText(c.funFact)) &&
    (c.questions === undefined ||
      (Array.isArray(c.questions) &&
        c.questions.every(
          (q) =>
            q &&
            typeof q.questionKey === "string" &&
            !!q.questionKey &&
            !keys.has(q.questionKey) &&
            !!keys.add(q.questionKey) &&
            typeof q.questionText === "string" &&
            typeof q.answerText === "string",
        )))
  );
}
const person = (v: FriendPerson | null) =>
  v === null ||
  (!!v && nullableText(v.displayHandle) && validFriendsCard(v.card));
export function validFriendsList(
  value: unknown,
  subject?: string,
): value is FriendsList {
  if (!value || typeof value !== "object") return false;
  const d = value as FriendsList,
    ids = new Set<string>();
  const unique = (id: unknown) =>
    isFriendId(id) && !ids.has(id) && !!ids.add(id);
  return (
    (d.ownPitch === null || validFriendsCard(d.ownPitch)) &&
    Array.isArray(d.matches) &&
    Array.isArray(d.pendingRequests) &&
    d.matches.every(
      (m) =>
        m &&
        unique(m.id) &&
        m.status === "accepted" &&
        date(m.createdAt) &&
        (m.lastMessageAt === null || date(m.lastMessageAt)) &&
        person(m.otherParticipant) &&
        (m.latestMessage === null ||
          (m.latestMessage &&
            typeof m.latestMessage.content === "string" &&
            isFriendId(m.latestMessage.senderUserId) &&
            date(m.latestMessage.createdAt))) &&
        (m.openingMessage == null ||
          (isFriendId(m.openingMessage.id) &&
            m.openingMessage.friendMatchId === m.id &&
            isFriendId(m.openingMessage.senderUserId) &&
            typeof m.openingMessage.content === "string" &&
            date(m.openingMessage.createdAt))),
    ) &&
    d.pendingRequests.every(
      (r) =>
        r &&
        unique(r.id) &&
        isFriendId(r.senderId) &&
        r.senderId !== subject &&
        date(r.createdAt) &&
        nullableText(r.messageText) &&
        person(r.sender),
    )
  );
}
export function friendBody(
  kind: FriendAction,
  reason?: string,
  details?: string,
): Record<string, string> {
  if (!["accept", "reject", "unmatch", "block", "report"].includes(kind))
    throw Error("Unsupported friendship action.");
  if (kind !== "report") return {};
  if (!reportReasons.some(([key]) => key === reason))
    throw Error("Choose a report reason.");
  return {
    reason: reason!,
    ...(reason === "other" && details?.trim()
      ? { details: details.trim() }
      : {}),
  };
}
export const FRIEND_REQUEST_MAX_WORDS = 100;
export const FRIEND_REQUEST_WORD_LIMIT_ERROR =
  `Your opening message must be ${FRIEND_REQUEST_MAX_WORDS} words or fewer.`;

export function countFriendRequestWords(text: string): number {
  return text.match(/\S+/g)?.length ?? 0;
}

export function validFriendBody(
  action: string,
  body: unknown,
  subject: string,
) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const b = body as Record<string, unknown>;
  if (action === "send")
    return (
      Object.keys(b).every((k) => ["recipientId", "messageText"].includes(k)) &&
      isFriendId(b.recipientId) &&
      b.recipientId !== subject &&
      typeof b.messageText === "string" &&
      b.messageText.trim().length > 0 &&
      countFriendRequestWords(b.messageText) <= FRIEND_REQUEST_MAX_WORDS
    );
  if (action === "report")
    return (
      Object.keys(b).every((k) => ["reason", "details"].includes(k)) &&
      reportReasons.some(([key]) => key === b.reason) &&
      (b.details === undefined || typeof b.details === "string")
    );
  if (action === "unmatch")
    return (
      Object.keys(b).every((k) => k === "reason") &&
      (b.reason === undefined || typeof b.reason === "string")
    );
  return (
    ["accept", "reject", "block"].includes(action) &&
    Object.keys(b).length === 0
  );
}
export function validFriendAck(
  kind: FriendAction,
  id: string,
  subject: string,
  value: unknown,
): boolean {
  if (!value || typeof value !== "object") return false;
  const data = value as {
    friendMatch?: unknown;
    friendMatchId?: unknown;
    reportId?: unknown;
  };
  const row = (
    kind === "accept" || kind === "block" || kind === "report"
      ? data.friendMatch
      : value
  ) as
    | { id: unknown; status: unknown; senderId: unknown; recipientId: unknown }
    | undefined;
  if (
    !row ||
    row.id !== id ||
    !isFriendId(row.senderId) ||
    !isFriendId(row.recipientId) ||
    row.senderId === row.recipientId ||
    (row.senderId !== subject && row.recipientId !== subject)
  )
    return false;
  if ((kind === "accept" || kind === "reject") && row.recipientId !== subject)
    return false;
  if ((kind === "block" || kind === "report") && data.friendMatchId !== id)
    return false;
  if (kind === "report" && !isFriendId(data.reportId)) return false;
  return (
    row.status ===
    {
      accept: "accepted",
      reject: "rejected",
      unmatch: "ended",
      block: "blocked",
      report: "blocked",
    }[kind]
  );
}
export const requestExpired = (
  request: Pick<FriendRequest, "createdAt">,
  now = Date.now(),
) => now >= Date.parse(request.createdAt) + 48 * 3600000;
export function friendErrorFields(
  code: unknown,
  details: unknown,
): {
  code?: string;
  details?: {
    action: "view_request" | "open_chat" | null;
    friendMatchId?: string;
  };
} {
  if (
    typeof code !== "string" ||
    ![
      "ALREADY_REQUESTED",
      "DAILY_CAP_REACHED",
      "FRIENDS_MODE_REQUIRED",
      "INVALID_RECIPIENT",
      "EMPTY_MESSAGE",
      "MESSAGE_TOO_LONG",
    ].includes(code)
  )
    return {};
  const out: ReturnType<typeof friendErrorFields> = { code };
  if (code === "ALREADY_REQUESTED" && details && typeof details === "object") {
    const d = details as { action?: unknown; friendMatchId?: unknown };
    out.details =
      (d.action === "view_request" || d.action === "open_chat") &&
      isFriendId(d.friendMatchId)
        ? { action: d.action, friendMatchId: d.friendMatchId }
        : { action: null };
  }
  return out;
}
