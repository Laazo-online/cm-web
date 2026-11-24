import type { OwnerResult } from "./friendsSubmission";
export async function checkFriendsDone(
  previous: OwnerResult | null,
  status: () => Promise<{ completed: boolean }>,
  available: () => Promise<string | null>,
): Promise<{ ready: boolean; error: string | null }> {
  if (previous) {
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
    return {
      ready: !error && current.completed,
      error:
        error ??
        (current.completed
          ? null
          : "Your Friends profile is still being prepared."),
    };
  } catch (e) {
    return {
      ready: false,
      error: e instanceof Error ? e.message : "Could not check your profile.",
    };
  }
}
