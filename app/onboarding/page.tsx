import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { redirect } from "next/navigation";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { getValidAccessToken } from "@/lib/server/session";
import {
  resolveOnboardingRoute,
  validOnboardingStatus,
  type OnboardingStatus,
} from "@/lib/onboarding";

// Server-rendered dispatcher — every path that needs to land the user
// "wherever onboarding currently is" (a fresh signup, a resumed login, a
// direct visit to /onboarding) comes through here rather than each
// guessing client-side. Resolving and redirecting server-side, before
// anything paints, avoids the blank-spinner flash cm-app's client-driven
// equivalent (app/(auth)/onboarding/index.tsx) has to show while its fetch
// is in flight.
//
// redirect() throws internally, so the two calls below are deliberately
// outside the try/catch — only the network call itself is guarded.
export default async function OnboardingEntry() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  let status: OnboardingStatus | null = null;
  try {
    status = await cmServerAuthedRequest<OnboardingStatus>(
      "/onboarding/status",
      {
        method: "GET",
        accessToken,
      },
    );
  } catch (err) {
    return await handleSsrFailure(err);
  }

  if (!validOnboardingStatus(status)) return <main><p role="alert">Could not verify onboarding status.</p><a href="/onboarding">Try again</a></main>;
  redirect(resolveOnboardingRoute(status));
}
