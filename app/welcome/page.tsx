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
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-6 pb-[max(16px,env(safe-area-inset-bottom))]">
      <div className="flex flex-1 flex-col items-center justify-center px-2 text-center">
        <h1 className="mt-4 text-[40px] leading-[44px] tracking-[-1px] text-(--text) [font-family:var(--font-lz-heading)]">You&apos;re in.</h1>
        <p className="mt-3 max-w-[300px] text-[15px] leading-[22px] text-(--text-muted)">
          We&apos;re finding people who think like you. You&apos;ll see them as matches become available.
        </p>
      </div>
      <Link replace href="/matches" className="rounded-full bg-(--accent) px-6 py-4 text-center font-semibold text-(--accent-text)">
        Start exploring
      </Link>
    </main>
  );
}
