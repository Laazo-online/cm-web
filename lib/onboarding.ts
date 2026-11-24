import { sessionJson } from "./authLifecycle";
export type Gender = "man" | "woman" | "non_binary";

export type OnboardingStep =
  "not_started" | "profile_basics" | "open_answers" | "trait_select" | "photos" | "completed";

export interface OnboardingStatus {
  onboardingStatus: "not_started" | "in_progress" | "completed";
  profileStatus: "pending" | "ready" | "failed";
  onboardingStep: OnboardingStep;
  nextTraitQuestionId?: string | null;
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
      return "/onboarding/trait-questions";
    case "trait_select":
      return status.nextTraitQuestionId === null ? "/onboarding/photos" : "/onboarding/trait-questions";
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
  init: { method?: "GET" | "POST"; body?: unknown; subject?: string } = {},
): Promise<{ data: T | null; error: string | null; status?: number; subject?: string }> {
  const method = init.method ?? "POST";
  try {
    const { response, json } = await sessionJson(`/api/onboarding/${path}`, {
      method,
      headers: { "Content-Type": "application/json", ...(init.subject ? { "x-onboarding-subject": init.subject } : {}) },
      cache: "no-store",
      ...(method === "POST" ? { body: JSON.stringify(init.body ?? {}) } : {}),
    });
    if (!response.ok || !json?.success) {
      return {
        data: null,
        status: response.status,
        error:
          typeof json?.error === "string"
            ? json.error
            : "Something went wrong.",
      };
    }
    return { data: json.data as T, error: null, subject: response.headers.get("x-onboarding-subject") ?? undefined };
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

export interface TraitQuestion { id: string; prompt: string; optionA: string; optionB: string; position: number; percentages?: { a: number; b: number } | null }
export type TraitChoice = "a" | "b";
export function getTraitQuestions(subject: string) {
  return callOnboardingApi<{ questions: TraitQuestion[]; nextTraitQuestionId: string | null }>("questions/trait", { method: "GET", subject });
}
export async function submitTraitAnswer(subject: string, questionId: string, choice: TraitChoice) {
  const result = await callOnboardingApi<{ onboardingStep: OnboardingStep; percentage: number }>("answers/trait", { subject, body: { questionId, choice } });
  if (!result.error && (!result.data || result.data.onboardingStep !== "trait_select" || !Number.isFinite(result.data.percentage) || result.data.percentage < 0 || result.data.percentage > 100)) return { data: null, error: "Could not verify your saved answer.", status: 502 };
  return result;
}
export function getPhotoUploadUrls(subject: string) {
  return callOnboardingApi<{ urls: PhotoUploadUrl[] }>("photos/upload-urls", { subject });
}

export function completePhotos(subject: string, photos: { position: number; s3Key: string }[]) {
  return callOnboardingApi<{ status: string; profileStatus: string }>(
    "photos/complete",
    {
      body: { photos }, subject,
    },
  );
}

export function validTraitCatalog(data: { questions: TraitQuestion[]; nextTraitQuestionId: string | null }): boolean {
  if (!Array.isArray(data.questions) || !data.questions.length || !(data.nextTraitQuestionId === null || typeof data.nextTraitQuestionId === "string")) return false;
  const ids = new Set<string>();
  return data.questions.every(q => {
    if (!q || typeof q.id !== "string" || !q.id || ids.has(q.id) || typeof q.prompt !== "string" || typeof q.optionA !== "string" || typeof q.optionB !== "string" || !Number.isFinite(q.position)) return false;
    ids.add(q.id);
    return q.percentages == null || (typeof q.percentages.a === "number" && q.percentages.a >= 0 && q.percentages.a <= 100 && typeof q.percentages.b === "number" && q.percentages.b >= 0 && q.percentages.b <= 100);
  }) && (data.nextTraitQuestionId === null || ids.has(data.nextTraitQuestionId));
}
