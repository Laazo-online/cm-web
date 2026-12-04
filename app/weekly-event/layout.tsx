import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest, CmServerError } from "@/lib/server/cmServer";
import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import { validOnboardingStatus } from "@/lib/onboarding";
import { AccountError } from "@/components/onboarding/AccountError";
import {
  WeeklyShell,
  type WeeklyViewer,
} from "@/components/weekly/WeeklyShell";
export default async function WeeklyLayout({
  children,
}: {
  children: ReactNode;
}) {
  const token = await getValidAccessToken();
  if (!token) redirect("/login");
  let me, status;
  try {
    [me, status] = await Promise.all([
      cmServerAuthedRequest<{
        id: string;
        displayHandle: string | null;
        status: string;
        profileStatus: string;
      }>("/users/me", { method: "GET", accessToken: token }),
      cmServerAuthedRequest<unknown>("/onboarding/status", {
        method: "GET",
        accessToken: token,
      }),
    ]);
  } catch (e) {
    if (e instanceof CmServerError && e.status !== 401)
      return <AccountError message={e.message} />;
    return await handleSsrFailure(e);
  }
  if (
    !validOnboardingStatus(status) ||
    !me ||
    typeof me.id !== "string" ||
    !me.id ||
    !(me.displayHandle === null || typeof me.displayHandle === "string") ||
    !["active", "paused", "suspended", "deleted"].includes(me.status) ||
    !["pending", "ready", "failed"].includes(me.profileStatus)
  )
    return (
      <AccountError message="Could not verify your weekly event account." />
    );
  const dating = status.onboardingStatus === "completed",
    viewer: WeeklyViewer = {
      ...me,
      datingCompleted: dating,
      accountHref: dating
        ? "/matches/profile"
        : status.friends.completed
          ? "/friends/account"
          : "/onboarding",
      backHref: dating
        ? "/matches"
        : status.friends.completed
          ? "/friends"
          : "/onboarding",
    };
  return (
    <WeeklyShell key={me.id} viewer={viewer}>
      {children}
    </WeeklyShell>
  );
}
