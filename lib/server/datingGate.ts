import { rememberModeCompletion, readModeCompletion } from "./modeCompletion";
import { cache } from "react";
import { cmServerAuthedRequest } from "./cmServer";
import { validOnboardingStatus, type OnboardingStatus } from "../onboarding";
import type { Me } from "../matchesApi";

export const getDatingViewer = cache((accessToken: string) =>
  cmServerAuthedRequest<Me>("/users/me", { method: "GET", accessToken }),
);
export const getModeGateStatus = cache(
  async (accessToken: string, mode: "dating" | "friends"): Promise<OnboardingStatus> => {
    const cached = readModeCompletion(accessToken, mode);
    if (cached) return cached;
    const status = await cmServerAuthedRequest<OnboardingStatus>(
      "/onboarding/status",
      { method: "GET", accessToken },
    );
    if (!validOnboardingStatus(status))
      throw new Error("Could not verify onboarding status.");
    rememberModeCompletion(accessToken, status);
    return status;
  },
);

// A cold chat request shares the layout's memoized read. Later chat requests
// reuse the confirmed gate while their own authenticated data requests run.
export async function getIncompleteDatingStatus(accessToken: string) {
  const status = await getModeGateStatus(accessToken, "dating");
  return status.onboardingStatus === "completed" ? null : status;
}
