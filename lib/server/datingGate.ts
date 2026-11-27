import { cache } from "react";
import { cmServerAuthedRequest } from "./cmServer";
import { validOnboardingStatus, type OnboardingStatus } from "../onboarding";
export const getDatingGateStatus = cache(
  async (accessToken: string): Promise<OnboardingStatus> => {
    const status = await cmServerAuthedRequest<OnboardingStatus>(
      "/onboarding/status",
      { method: "GET", accessToken },
    );
    if (!validOnboardingStatus(status))
      throw new Error("Could not verify onboarding status.");
    return status;
  },
);
