import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import {
  resolveOnboardingRoute,
  validOnboardingStatus,
  type OnboardingStatus,
} from "@/lib/onboarding";
import { AccountModes } from "@/components/onboarding/AccountModes";
export default async function FriendsPage() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");
  let status: OnboardingStatus;
  try {
    status = await cmServerAuthedRequest<OnboardingStatus>(
      "/onboarding/status",
      { method: "GET", accessToken },
    );
  } catch (err) {
    return await handleSsrFailure(err);
  }
  if (!validOnboardingStatus(status))
    return (
      <main role="alert">
        Could not verify onboarding status. <a href="/friends">Try again</a>
      </main>
    );
  if (!status.friends.completed) redirect(resolveOnboardingRoute(status));
  return <AccountModes mode="friends" />;
}
