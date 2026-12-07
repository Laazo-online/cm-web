import { ModeDone } from "@/components/onboarding/ModeDone";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { AccountError } from "@/components/onboarding/AccountError";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import {
  resolveOnboardingRoute,
  validOnboardingStatus,
  type OnboardingStatus,
} from "@/lib/onboarding";
import {
  accountMessage,
  type AccountPresentation,
} from "@/lib/accountPresentation";
export default async function WelcomePage() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");
  let status: OnboardingStatus;
  let account: AccountPresentation;
  try {
    [status, account] = await Promise.all([
      cmServerAuthedRequest<OnboardingStatus>("/onboarding/status", {
        method: "GET",
        accessToken,
      }),
      cmServerAuthedRequest<AccountPresentation>("/users/me", {
        method: "GET",
        accessToken,
      }),
    ]);
  } catch (err) {
    if (err instanceof CmServerError && err.status !== 401)
      return <AccountError message={err.message} />;
    return await handleSsrFailure(err);
  }
  if (!validOnboardingStatus(status))
    return (
      <main role="alert">
        Could not verify onboarding status. <a href="/welcome">Try again</a>
      </main>
    );
  if (status.onboardingStatus !== "completed")
    redirect(resolveOnboardingRoute(status));
  if (account.status === "suspended" || account.status === "deleted")
    return <AccountError message={accountMessage(account, true) ?? "Your account is unavailable."} />;
  return <ModeDone mode="dating" ready />;
}
