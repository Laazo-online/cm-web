import { WelcomeActions } from "@/components/onboarding/WelcomeActions";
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
  return (
    <main className="flex min-h-screen items-center justify-center bg-(--fern-800) p-6 text-center text-(--paper-dim)">
      <div>
        <h1 className="text-4xl text-(--sand-300)">Dating profile</h1>
        <p className="mt-3">
          {accountMessage(account, true) ?? "Your Dating profile is ready."}
        </p>
        <WelcomeActions
          available={!["suspended", "deleted"].includes(account.status)}
        />
      </div>
    </main>
  );
}
