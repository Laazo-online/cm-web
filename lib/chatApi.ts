import { cmGet } from "./cmClient";

export interface Message {
  id: string;
  matchId: string;
  senderUserId: string;
  content: string;
  createdAt: string;
  clientMessageId?: string;
}

export interface MessagePage {
  messages: Message[];
  nextCursor?: string | null;
  hasMore?: boolean;
}

export interface PitchCardData {
  displayHandle: string | null;
  sharedHighlight?: {
    question: string;
    answer: string;
    campusPercent: number | null;
  } | null;
  pitch: string;
  funFact: string | null;
}

export interface RevealStatus {
  selfReady: boolean;
  otherReady: boolean;
  revealed: boolean;
}

export interface RevealedPhoto {
  position: number;
  photoUrl: string;
}

export function getMatchMessages(
  matchId: string,
  opts: { cursor?: string; since?: string; limit?: number } = {},
): Promise<MessagePage> {
  const params = new URLSearchParams();
  if (opts.since) params.set("since", opts.since);
  else if (opts.cursor) params.set("cursor", opts.cursor);
  if (opts.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return cmGet<MessagePage>(`matches/${matchId}/messages${qs ? `?${qs}` : ""}`);
}

export function getPitch(matchId: string): Promise<PitchCardData | null> {
  return cmGet<PitchCardData | null>(`matches/${matchId}/pitch`);
}

export function getRevealStatus(matchId: string): Promise<RevealStatus> {
  return cmGet<RevealStatus>(`matches/${matchId}/reveal-status`);
}

export function getRevealedPhotos(
  matchId: string,
): Promise<{ photos: RevealedPhoto[]; expiresIn: number }> {
  return cmGet(`matches/${matchId}/photos`);
}
