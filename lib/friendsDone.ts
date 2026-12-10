import type { OwnerResult } from "./friendsSubmission";
import type { FriendsPitchRecovery } from "./onboarding";

type FriendsDoneStatus = {
  completed: boolean;
  pitchRecovery?: FriendsPitchRecovery | null;
  datingReady?: boolean;
};

type FriendsDoneResult = {
  ready: boolean;
  error: string | null;
  recovery?: FriendsPitchRecovery;
  datingReady?: boolean;
};

export async function checkFriendsDone(
  previous: OwnerResult | null,
  status: () => Promise<FriendsDoneStatus>,
  available: () => Promise<string | null>,
): Promise<FriendsDoneResult> {
  if (previous && previous.kind !== "queued") {
    const error = await available();
    return {
      ready: !error && previous.kind === "ready",
      error:
        error ??
        (previous.kind === "ready"
          ? null
          : (previous.error ??
            "Your Friends profile is still being prepared.")),
    };
  }
  try {
    const current = await status();
    const error = await available();
    if (error) return { ready: false, error };
    const access = current.datingReady === undefined ? {} : { datingReady: current.datingReady };
    if (!current.completed && current.pitchRecovery) {
      return { ready: false, error: null, recovery: current.pitchRecovery, ...access };
    }
    return {
      ready: current.completed,
      error: current.completed ? null : "Your Friends profile is still being prepared.",
      ...access,
    };
  } catch (e) {
    return {
      ready: false,
      error: e instanceof Error ? e.message : "Could not check your profile.",
      ...(previous?.kind === "queued" && { recovery: "queued" as const }),
    };
  }
}
