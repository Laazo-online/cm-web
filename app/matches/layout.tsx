import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { MatchesShell } from "@/components/matches/MatchesShell";
import {
  resolveOnboardingRoute,
  type OnboardingStatus,
} from "@/lib/onboarding";
import { getModeGateStatus, getDatingViewer } from "@/lib/server/datingGate";
import type { Me, MatchListItem } from "@/lib/matchesApi";

export default async function MatchesLayout({
  children,
}: {
  children: ReactNode;
}) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  let status: OnboardingStatus;
  try {
    status = await getModeGateStatus(accessToken, "dating");
  } catch (err) {
    return await handleSsrFailure(err);
  }
  if (status.onboardingStatus !== "completed")
    redirect(resolveOnboardingRoute(status));

  let me: Me;
  let matchesPage: { matches: MatchListItem[]; nextCursor: string | null };
  try {
    [me, matchesPage] = await Promise.all([
      getDatingViewer(accessToken),
      cmServerAuthedRequest<{
        matches: MatchListItem[];
        nextCursor: string | null;
      }>("/matches?status=active", { method: "GET", accessToken }),
    ]);
  } catch (err) {
    return await handleSsrFailure(err);
  }

  return (
    <MatchesShell
      key={me.id}
      friendsCompleted={status.friends.completed}
      pitchRecovery={status.pitchRecovery}
      me={me}
      initialMatches={matchesPage.matches}
      initialNextCursor={matchesPage.nextCursor}
    >
      {children}
    </MatchesShell>
  );
}
