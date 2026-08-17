// Client-side users-domain calls — currently just the one endpoint that
// doesn't fit lib/onboarding.ts's /onboarding/* scope. See
// app/api/users/me/dob-mismatch-block/route.ts for what this does.
export async function blockUnverifiedAccount(): Promise<string | null> {
  try {
    const response = await fetch("/api/users/me/dob-mismatch-block", {
      method: "POST",
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success) {
      return typeof json?.error === "string"
        ? json.error
        : "Something went wrong.";
    }
    return null;
  } catch {
    return "Could not reach the server. Check your connection and try again.";
  }
}
