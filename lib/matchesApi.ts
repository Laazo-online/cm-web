import { cmGet } from "./cmClient";

export type AdmissionStatus = "on_pause" | "pending_clearance" | "admitted";

export interface OtherParticipant {
  displayHandle: string;
  pitch: string;
  funFact: string | null;
}

export interface MatchListItem {
  id: string;
  source?: "standard" | "event";
  status: "active" | "ended" | "blocked" | "expired";
  createdAt: string;
  otherParticipant: OtherParticipant | null;
}

export interface MatchPreview {
  id?: string;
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

export async function getMatches(current: () => boolean = () => true): Promise<{
  matches: MatchListItem[];
  nextCursor: string | null;
}> {
  const matches = new Map<string, MatchListItem>(),
    seen = new Set<string>();
  let cursor: string | null = null;
  do {
    if (!current()) throw Error("Your session changed.");
    const query = new URLSearchParams({ status: "active", limit: "50" });
    if (cursor) query.set("cursor", cursor);
    const page: { matches: MatchListItem[]; nextCursor: string | null } =
      await cmGet(`matches?${query}`);
    if (!current()) throw Error("Your session changed.");
    if (
      !page ||
      !Array.isArray(page.matches) ||
      !page.matches.every(
        (m) => m && typeof m.id === "string" && m.status === "active",
      ) ||
      (page.nextCursor != null &&
        (typeof page.nextCursor !== "string" || !page.nextCursor))
    )
      throw Error("Could not verify matches. Please retry.");
    for (const match of page.matches) matches.set(match.id, match);
    cursor = page.nextCursor ?? null;
    if (cursor) {
      if (seen.has(cursor) || seen.size >= 100)
        throw Error("Match pagination could not be completed. Please retry.");
      seen.add(cursor);
    }
  } while (cursor);
  return { matches: [...matches.values()], nextCursor: null };
}

export function getMe(): Promise<Me> {
  return cmGet("users/me");
}
