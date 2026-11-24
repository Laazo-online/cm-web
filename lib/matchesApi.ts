import { cmGet } from "./cmClient";

export type AdmissionStatus =
  | "on_pause"
  | "pending_clearance"
  | "admitted";

export interface OtherParticipant {
  displayHandle: string;
  pitch: string;
  funFact: string | null;
}

export interface MatchListItem {
  id: string;
  status: "active" | "ended" | "blocked" | "expired";
  createdAt: string;
  otherParticipant: OtherParticipant | null;
}

export interface MatchPreview {
  content: string;
  senderUserId: string;
  createdAt: string;
}

export interface Me {
  id: string;
  displayHandle: string;
  status: "active" | "paused" | "suspended" | "deleted";
  profileStatus: "pending" | "ready" | "failed";
  pausedReason: string | null;
  lookingFor: string[];
  waitlisted: boolean;
  admissionStatus: AdmissionStatus;
}

export function getMatches(): Promise<{
  matches: MatchListItem[];
  nextCursor: string | null;
}> {
  return cmGet("matches?status=active");
}

export function getMe(): Promise<Me> {
  return cmGet("users/me");
}
