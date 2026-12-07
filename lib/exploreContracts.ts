import {
  isFriendId,
  validFriendsCard,
  validFriendBody,
  type FriendsCard,
} from "./friendsContracts";
export interface ExploreCandidate {
  candidateId: string;
  displayHandle: string | null;
  card: FriendsCard;
}
export interface ExploreLock {
  friendMatchId: string;
  recipientId: string;
  sentAt: string;
  expiresAt: string;
}
export interface ExploreStatus {
  sendsRemainingToday: number;
  requestSlotResetsAt: string[];
  lockedCards: ExploreLock[];
  rotatesAt: string;
  hasUnservedCandidates?: boolean;
  servedCandidateIds?: string[];
  excludedCandidateIds?: string[];
}
export interface ExplorePage extends ExploreStatus {
  ownCard: FriendsCard;
  candidates: ExploreCandidate[];
  nextCursor: number | null;
}
export interface ExploreSnapshot {
  ownCard: FriendsCard;
  candidates: ExploreCandidate[];
  servedIds: string[];
  openedIds: string[];
  nextCursor: number | null;
  rotatesAt: string;
}
export const validDate = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v));
const uniqueIds = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(isFriendId) && new Set(v).size === v.length;
export function validCandidate(
  v: unknown,
  subject: string,
): v is ExploreCandidate {
  if (!v || typeof v !== "object") return false;
  const c = v as ExploreCandidate;
  return (
    isFriendId(c.candidateId) &&
    c.candidateId !== subject &&
    (c.displayHandle === null || typeof c.displayHandle === "string") &&
    validFriendsCard(c.card)
  );
}
export function validExploreStatus(v: unknown): v is ExploreStatus {
  if (!v || typeof v !== "object") return false;
  const s = v as ExploreStatus;
  return (
    Number.isInteger(s.sendsRemainingToday) &&
    s.sendsRemainingToday >= 0 &&
    s.sendsRemainingToday <= 2 &&
    validDate(s.rotatesAt) &&
    Array.isArray(s.requestSlotResetsAt) &&
    s.requestSlotResetsAt.every(validDate) &&
    Array.isArray(s.lockedCards) &&
    s.lockedCards.every(
      (l) =>
        l &&
        isFriendId(l.friendMatchId) &&
        isFriendId(l.recipientId) &&
        validDate(l.sentAt) &&
        validDate(l.expiresAt) &&
        Date.parse(l.expiresAt) >= Date.parse(l.sentAt),
    ) &&
    new Set(s.lockedCards.map((l) => l.friendMatchId)).size ===
      s.lockedCards.length &&
    (s.hasUnservedCandidates === undefined ||
      typeof s.hasUnservedCandidates === "boolean") &&
    (s.servedCandidateIds === undefined || uniqueIds(s.servedCandidateIds)) &&
    (s.excludedCandidateIds === undefined || uniqueIds(s.excludedCandidateIds))
  );
}
export function validExplorePage(
  v: unknown,
  subject: string,
): v is ExplorePage {
  if (!validExploreStatus(v)) return false;
  const p = v as ExplorePage;
  return (
    validFriendsCard(p.ownCard) &&
    Array.isArray(p.candidates) &&
    p.candidates.length <= 8 &&
    p.candidates.every((c) => validCandidate(c, subject)) &&
    new Set(p.candidates.map((c) => c.candidateId)).size ===
      p.candidates.length &&
    (p.nextCursor === null ||
      (Number.isSafeInteger(p.nextCursor) && p.nextCursor >= 0))
  );
}
export function validExploreSnapshot(
  v: unknown,
  subject: string,
  now = Date.now(),
): v is ExploreSnapshot {
  if (!v || typeof v !== "object") return false;
  const p = v as ExploreSnapshot;
  return (
    validFriendsCard(p.ownCard) &&
    validDate(p.rotatesAt) &&
    Date.parse(p.rotatesAt) > now &&
    Date.parse(p.rotatesAt) <= now + 48 * 3600000 + 60000 &&
    uniqueIds(p.servedIds) &&
    p.servedIds.length <= 8 &&
    !p.servedIds.includes(subject) &&
    uniqueIds(p.openedIds) &&
    p.openedIds.every((id) => p.servedIds.includes(id)) &&
    Array.isArray(p.candidates) &&
    p.candidates.every(
      (c) => validCandidate(c, subject) && p.servedIds.includes(c.candidateId),
    ) &&
    new Set(p.candidates.map((c) => c.candidateId)).size ===
      p.candidates.length &&
    (p.nextCursor === null ||
      (Number.isSafeInteger(p.nextCursor) && p.nextCursor >= 0))
  );
}
export function validExploreBody(path: string, body: unknown, subject: string) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const parts = path.split("/");
  if (
    parts.length !== 4 ||
    parts[0] !== "explore" ||
    parts[1] !== "candidates" ||
    !isFriendId(parts[2]) ||
    parts[2].toLowerCase() === subject.toLowerCase()
  )
    return false;
  return (
    (parts[3] === "opened" && Object.keys(body).length === 0) ||
    (parts[3] === "report" && validFriendBody("report", body, subject))
  );
}
