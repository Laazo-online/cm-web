import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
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
    // This data is required to render anything under /matches — there's no
    // "safe" page to fall back to other than /login again, matching the
    // guard above's behavior for a missing token.
    if (err instanceof CmServerError) redirect("/login");
    throw err;
  }

  return (
    <MatchesShell me={me} initialMatches={matchesPage.matches}>
      {children}
    </MatchesShell>
  );
}
