// Client-side onboarding API layer — thin fetch wrappers over
// /api/onboarding/[...path] (the BFF proxy to cm-server's /onboarding/*),
// typed to match ../cm-server/docs/API.md exactly. Deliberately simpler
// than cm-app's lib/onboarding.ts: this app uses blocking submit-then-
// navigate (not navigate-now-save-in-background), so there's no
// queueSubmit/withRetry ordering queue to port — a step's own submit
// handler awaits the call directly and only advances on success.

export type Gender = "man" | "woman" | "non_binary";

export type OnboardingStep =
  "not_started" | "profile_basics" | "open_answers" | "photos" | "completed";

export interface OnboardingStatus {
  onboardingStatus: "not_started" | "in_progress" | "completed";
  profileStatus: "pending" | "ready" | "failed";
  onboardingStep: OnboardingStep;
}

export interface OpenQuestion {
  key: string;
  text: string;
}

export interface PhotoUploadUrl {
  position: number;
  s3Key: string;
  uploadUrl: string;
}

// Single mapping from status to destination route, used by both the
// server-side entry redirect (app/onboarding/page.tsx) and anything else
// that already has a fetched status. 'completed' goes straight to
// /matches — /welcome is a one-time interstitial reached only right after
// finishing onboarding (see app/onboarding/photos/page.tsx's own
// router.push("/welcome")), never through this status-resolution path, so
// a returning user never sees it again on login/session-resume.
export function resolveOnboardingRoute(status: OnboardingStatus): string {
  if (status.onboardingStatus === "completed") return "/matches";

  switch (status.onboardingStep) {
    case "not_started":
      return "/onboarding/profile-basics";
    case "profile_basics":
      return "/onboarding/open-questions";
    case "open_answers":
    case "photos":
      return "/onboarding/photos";
    default:
      // Defensive fallback for an unrecognized step value, same reasoning
      // as cm-app's version of this function.
      return "/onboarding/profile-basics";
  }
}

async function callOnboardingApi<T>(
  path: string,
  init: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<{ data: T | null; error: string | null }> {
  const method = init.method ?? "POST";
  try {
    const response = await fetch(`/api/onboarding/${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      ...(method === "POST" ? { body: JSON.stringify(init.body ?? {}) } : {}),
    });
    const json = await response.json().catch(() => null);
    if (!response.ok || !json?.success) {
      return {
        data: null,
        error:
          typeof json?.error === "string"
            ? json.error
            : "Something went wrong.",
      };
    }
    return { data: json.data as T, error: null };
  } catch {
    return {
      data: null,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
}

export function getOnboardingStatus() {
  return callOnboardingApi<OnboardingStatus>("status", { method: "GET" });
}

export function submitProfileBasics(input: {
  gender: Gender;
  lookingFor: Gender[];
  dateOfBirth: string;
  agePreferenceMin: number;
  agePreferenceMax: number;
}) {
  return callOnboardingApi<{ onboardingStep: OnboardingStep }>(
    "profile-basics",
    { body: input },
  );
}

export function getOpenQuestions() {
  return callOnboardingApi<{ questions: OpenQuestion[] }>("questions/open", {
    method: "GET",
  });
}

export function submitOpenAnswers(
  answers: { questionKey: string; answerText: string }[],
) {
  return callOnboardingApi<{ onboardingStep: OnboardingStep }>("answers/open", {
    body: { answers },
  });
}

export function getPhotoUploadUrls() {
  return callOnboardingApi<{ urls: PhotoUploadUrl[] }>("photos/upload-urls");
}

export function completePhotos(photos: { position: number; s3Key: string }[]) {
  return callOnboardingApi<{ status: string; profileStatus: string }>(
    "photos/complete",
    {
      body: { photos },
    },
  );
}
