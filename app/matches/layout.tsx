import { handleSsrFailure } from "@/lib/server/ssrRecovery";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { MatchesShell } from "@/components/matches/MatchesShell";
import type { Me, MatchListItem } from "@/lib/matchesApi";

export default async function MatchesLayout({
  children,
}: {
  children: ReactNode;
}) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  let me: Me;
  let matchesPage: { matches: MatchListItem[]; nextCursor: string | null };
  try {
    [me, matchesPage] = await Promise.all([
      cmServerAuthedRequest<Me>("/users/me", { method: "GET", accessToken }),
      cmServerAuthedRequest<{ matches: MatchListItem[]; nextCursor: string | null }>(
        "/matches?status=active",
        { method: "GET", accessToken },
      ),
    ]);
  } catch (err) {
    return await handleSsrFailure(err);
  }

  return (
    <MatchesShell me={me} initialMatches={matchesPage.matches}>
      {children}
    </MatchesShell>
  );
}
