import { sessionJson } from "./authLifecycle";
export type Gender = "man" | "woman" | "non_binary";

export type OnboardingStep =
  "not_started" | "profile_basics" | "open_answers" | "trait_select" | "photos" | "completed";

export type FriendsPitchRecovery = "queued" | "unavailable";

export interface OnboardingStatus {
  onboardingStatus: "not_started" | "in_progress" | "completed";
  pitchRecovery?: "queued" | "rejected" | "unavailable" | null;
  profileStatus: "pending" | "ready" | "failed";
  onboardingStep: OnboardingStep;
  nextTraitQuestionId?: string | null;
  dating: { started: boolean };
  friends: { started: boolean; completed: boolean; pitchRecovery?: FriendsPitchRecovery | null };
}

export interface OpenQuestion {
  category?: string | null;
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
  if (status.friends.completed) return "/friends";
  if (status.friends.pitchRecovery) return resolveFriendsSetupRoute(status);
  if (status.onboardingStep !== "not_started" || status.dating.started) return resolveDatingStepRoute(status);
  if (status.friends.started) return "/onboarding/friends/questions";
  return "/onboarding/choose-mode";
}

export function resolveFriendsSetupRoute(status: OnboardingStatus) {
  return status.friends.pitchRecovery
    ? "/friends"
    : "/onboarding/friends/questions";
}

export function resolveDatingStepRoute(status: OnboardingStatus): string {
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
): Promise<{ data: T | null; error: string | null; status?: number; subject?: string; uncertain?: boolean }> {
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
        ...(response.status === 502 || response.status === 504 || json?.code === "SESSION_UNAVAILABLE" ? { uncertain: true } : {}),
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
      uncertain: true,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
}

export function validOnboardingStatus(value: unknown): value is OnboardingStatus {
  if (!value || typeof value !== "object") return false;
  const s = value as OnboardingStatus;
  const recovery = s.friends?.pitchRecovery;
  return ["not_started", "in_progress", "completed"].includes(s.onboardingStatus) && typeof s.onboardingStep === "string" && ["pending", "ready", "failed"].includes(s.profileStatus) && typeof s.dating?.started === "boolean" && typeof s.friends?.started === "boolean" && typeof s.friends?.completed === "boolean" && (recovery == null || recovery === "queued" || recovery === "unavailable");
}
export async function getOnboardingStatus() {
  const result = await callOnboardingApi<OnboardingStatus>("status", { method: "GET" });
  if (!result.error && (!validOnboardingStatus(result.data) || !result.subject)) return { data: null, error: "Could not verify onboarding status. Please try again." };
  return result;
}

export function submitProfileBasics(subject: string, input: {
  gender: Gender;
  lookingFor: Gender[];
  agePreferenceMin: number;
  agePreferenceMax: number;
}) {
  return callOnboardingApi<{ onboardingStep: OnboardingStep }>(
    "profile-basics",
    { body: input, subject },
  );
}

export function getOpenQuestions() {
  return callOnboardingApi<{ questions: OpenQuestion[] }>("questions/open", {
    method: "GET",
  });
}

export function submitOpenAnswers(
  subject: string, answers: { questionKey: string; answerText: string }[],
) {
  return callOnboardingApi<{ onboardingStep: OnboardingStep }>("answers/open", {
    body: { answers }, subject,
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

export function validFriendsCatalog(data: { questions: OpenQuestion[] }): boolean {
  if (!data || !Array.isArray(data.questions) || data.questions.length < 3) return false;
  const keys = new Set<string>();
  return data.questions.every(q => {
    if (!q || typeof q.key !== "string" || !q.key.trim() || keys.has(q.key) || typeof q.text !== "string" || !q.text.trim()) return false;
    keys.add(q.key); return true;
  });
}

export async function getFriendsQuestions(subject: string, includeDraft = false) {
  const result = await callOnboardingApi<{ questions: OpenQuestion[]; answers?: { questionKey: string; answerText: string }[] }>(
    includeDraft ? "friends/questions?edit=1" : "friends/questions", { method: "GET", subject },
  );
  if (!result.error && (!result.data || !validFriendsCatalog(result.data))) return { data: null, error: "Could not verify the questions. Please try again." };
  const answers = result.data?.answers;
  if (answers !== undefined && (!Array.isArray(answers) || answers.some((answer) => !answer || typeof answer.questionKey !== "string" || typeof answer.answerText !== "string"))) {
    return { data: null, error: "Could not verify your saved answers. Please try again." };
  }
  return result;
}
export async function verifyAvailableAccount(subject: string): Promise<string | null> {
  try {
    const { response, json } = await sessionJson("/api/cm/users/me");
    if (!response.ok || !json?.success || !json.data || json.data.id !== subject) return typeof json?.error === "string" ? json.error : "Could not verify your account.";
    if (["suspended", "deleted"].includes(json.data.status)) return "Your account is unavailable.";
    if (!["active", "paused"].includes(json.data.status)) return "Could not verify your account.";
    return null;
  } catch { return "Could not verify your account. Please try again."; }
}
export async function startMode(subject: string, mode: "dating" | "friends") {
  const unavailable = await verifyAvailableAccount(subject); if (unavailable) return {data: null, error: unavailable};
  const result = await callOnboardingApi<{status: string}>(mode === "dating" ? "start" : "friends/start", {subject});
  if (!result.error && result.data?.status !== "started") return {data: null, error: "Could not confirm your selection."};
  return result;
}
export async function submitFriendsAnswers(subject: string, answers: {questionKey: string; answerText: string}[], canSend: () => boolean = () => true) {
  const cleaned = answers.map(a => ({questionKey: a.questionKey, answerText: a.answerText.trim()}));
  if (cleaned.length !== 3 || new Set(cleaned.map(a => a.questionKey)).size !== 3 || cleaned.some(a => !a.questionKey || !a.answerText || a.answerText.length > 2000)) return {data: null, error: "Choose three questions and answer each one (up to 2000 characters).", notSent: true};
  const unavailable = await verifyAvailableAccount(subject); if (unavailable) return {data: null, error: unavailable, notSent: true};
  if (!canSend()) return {data: null, error: "Submission no longer needed.", notSent: true};
  const result = await callOnboardingApi<{status: "completed" | "queued"}>("friends/answers", {subject, body: {answers: cleaned}});
  if (!result.error && result.data?.status !== "completed" && result.data?.status !== "queued") return {data: null, error: "Could not confirm your answers.", uncertain: true};
  return result;
}
