import type { OnboardingStatus } from "./onboarding";
export function datingWriteAllowed(
  path: string,
  status: Pick<
    OnboardingStatus,
    "onboardingStatus" | "onboardingStep" | "nextTraitQuestionId"
  >,
  questionId?: unknown,
): boolean {
  if (status.onboardingStatus === "completed") return false;
  switch (path) {
    case "profile-basics":
      return (
        status.onboardingStep === "not_started" ||
        ![
          "profile_basics",
          "open_answers",
          "trait_select",
          "photos",
          "completed",
        ].includes(status.onboardingStep)
      );
    case "answers/open":
      return status.onboardingStep === "profile_basics";
    case "answers/trait":
      return (
        status.onboardingStep === "open_answers" ||
        status.onboardingStep === "trait_select" ||
        (status.onboardingStep === "photos" &&
          typeof status.nextTraitQuestionId === "string" &&
          status.nextTraitQuestionId === questionId)
      );
    case "photos/upload-urls":
    case "photos/complete":
      return (
        status.onboardingStep === "photos" ||
        (status.onboardingStep === "trait_select" &&
          status.nextTraitQuestionId === null)
      );
    default:
      return false;
  }
}
