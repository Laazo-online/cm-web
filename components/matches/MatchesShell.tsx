"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { enterDatingSocket } from "@/lib/socket";
import { CurrentUserProvider } from "./CurrentUserContext";
import { ConversationLayout } from "../chat/ConversationLayout";
import { MatchesListPane } from "./MatchesListPane";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// Keep the list mounted so realtime previews update while a conversation is open.
export function MatchesShell({
  me,
  initialMatches,
  children,
  friendsCompleted,
}: {
  friendsCompleted: boolean;
  me: Me;
  initialMatches: MatchListItem[];
  children: ReactNode;
}) {
  useEffect(() => enterDatingSocket(), []);
  const pathname = usePathname();
  const from = useSearchParams().get("from");
  const showingList = pathname === "/matches";

  const showingProfile = pathname === "/matches/profile";
  const eventConversation =
    /^\/matches\/[^/]+$/.test(pathname) && !showingProfile && from === "event";

  return (
    <CurrentUserProvider me={me}>
      <ConversationLayout
        dating
        friends={friendsCompleted}
        account="/matches/profile"
        activePath={eventConversation ? "/weekly-event" : undefined}
        showingList={showingList}
        showTabs={showingList || showingProfile}
        hideList={showingProfile || eventConversation}
        list={
          <MatchesListPane
            initialMatches={initialMatches}
            initialWaitlisted={me.waitlisted}
            initialAdmissionStatus={me.admissionStatus}
          />
        }
      >
        {children}
      </ConversationLayout>
    </CurrentUserProvider>
  );
}
