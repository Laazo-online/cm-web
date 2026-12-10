import { ModeDone } from "@/components/onboarding/ModeDone";
import Link from "next/link";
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
  if (status.profileStatus === "failed") {
    return <ModeDone mode="dating" ready title={status.pitchRecovery === "queued" ? "Your pitch is on its way" : "Let’s try your pitch again"} message={
      status.pitchRecovery === "queued" ? "Your answers are saved. We’ll try preparing your pitch again automatically."
      : status.pitchRecovery === "rejected" ? "An answer was flagged for offensive content. Edit your answers to finish your pitch."
      : "Review your answers and submit them again to prepare your Dating pitch."
    }><Link className="lz-primary mt-6 rounded-full px-7 py-3 font-semibold" href="/onboarding/retake/dating">Edit Dating answers</Link></ModeDone>;
  }
  return <ModeDone mode="dating" ready />;
}
