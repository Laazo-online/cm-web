import type { RevealStatus, RevealedPhoto } from "./chatApi";
function validMediaUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export const reportReasons = [
  ["spam", "Spam"],
  ["harassment", "Harassment"],
  ["fake_profile", "Fake profile"],
  ["inappropriate_behaviour", "Inappropriate behaviour"],
  ["other", "Something else"],
] as const;
export const unmatchReasons = [
  ["inactive", "They stopped replying"],
  ["no_connection", "Didn't feel a connection"],
  ["found_someone", "Matched with someone else"],
  ["not_ready", "Not ready to date right now"],
  ["other", "Something else"],
] as const;
export type ThreadAction = "consent" | "unmatch" | "block" | "report";
export type ModerationAction = Exclude<ThreadAction, "consent">;
export function actionPayload(
  matchId: string,
  kind: ThreadAction,
  reason?: string,
  details?: string,
) {
  if (kind === "report") {
    if (!reportReasons.some(([value]) => value === reason))
      throw Error("Choose a report reason.");
    return {
      event: "report:user",
      body: {
        matchId,
        reason,
        ...(reason === "other" && details?.trim()
          ? { details: details.trim() }
          : {}),
      },
    };
  }
  if (kind === "unmatch") {
    if (!unmatchReasons.some(([value]) => value === reason))
      throw Error("Choose an unmatch reason.");
    return {
      event: "unmatch:user",
      body: {
        matchId,
        ...(reason === "inactive" ? { reason: "inactive" } : {}),
      },
    };
  }
  if (kind !== "consent" && kind !== "block")
    throw Error("Unsupported chat action.");
  return {
    event: kind === "consent" ? "photo:request" : "block:user",
    body: { matchId },
  };
}
export function validRevealStatus(value: unknown): value is RevealStatus {
  if (!value || typeof value !== "object") return false;
  const s = value as RevealStatus;
  return (
    typeof s.selfReady === "boolean" &&
    typeof s.otherReady === "boolean" &&
    typeof s.revealed === "boolean" &&
    (!s.revealed || (s.selfReady && s.otherReady))
  );
}
export function validRevealedPhotos(
  value: unknown,
): value is { photos: RevealedPhoto[]; expiresIn: number } {
  if (!value || typeof value !== "object") return false;
  const data = value as { photos: RevealedPhoto[]; expiresIn: number },
    seen = new Set<number>();
  return (
    Number.isFinite(data.expiresIn) &&
    data.expiresIn > 0 &&
    Array.isArray(data.photos) &&
    data.photos.every(
      (p) =>
        p &&
        [1, 2, 3].includes(p.position) &&
        !seen.has(p.position) &&
        !!seen.add(p.position) &&
        validMediaUrl(p.photoUrl),
    )
  );
}
