import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { CurrentUserProvider } from "@/components/matches/CurrentUserContext";
import { MatchesListPane } from "@/components/matches/MatchesListPane";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// NOTE: this layout's render is replaced in Task 10 by <MatchesShell>,
// which adds the left rail, profile avatar, and responsive pane toggle.
// This intermediate version exists so /matches is fetch-correct and
// testable before that shell is built.
export default async function MatchesLayout({
  children,
}: {
  children: ReactNode;
}) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  const [me, matchesPage] = await Promise.all([
    cmServerAuthedRequest<Me>("/users/me", { method: "GET", accessToken }),
    cmServerAuthedRequest<{ matches: MatchListItem[]; nextCursor: string | null }>(
      "/matches?status=active",
      { method: "GET", accessToken },
    ),
  ]);

  return (
    <CurrentUserProvider me={me}>
      <div className="flex h-dvh w-full bg-(--fern-800)">
        <div className="flex h-full w-full flex-col lg:w-[360px] lg:flex-none lg:border-r lg:border-(--border-subtle)">
          <MatchesListPane
            initialMatches={matchesPage.matches}
            initialWaitlisted={me.waitlisted}
            initialAdmissionStatus={me.admissionStatus}
          />
        </div>
        <div className="hidden h-full min-w-0 flex-1 lg:flex">{children}</div>
      </div>
    </CurrentUserProvider>
  );
}
