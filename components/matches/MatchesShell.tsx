"use client";

import { type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CurrentUserProvider } from "./CurrentUserContext";
import { ConversationLayout } from "../chat/ConversationLayout";
import { MatchesListPane } from "./MatchesListPane";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// Keep the list mounted so realtime previews update while a conversation is open.
export function MatchesShell({
  me,
  initialMatches,
  initialNextCursor,
  children,
  friendsCompleted,
}: {
  friendsCompleted: boolean;
  me: Me;
  initialMatches: MatchListItem[];
  initialNextCursor: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const showingList = pathname === "/matches";

  const showingProfile = pathname === "/matches/profile";
  return (
    <CurrentUserProvider me={me}>
      <ConversationLayout
        dating
        friends={friendsCompleted}
        account="/matches/profile"
        showingList={showingList}
        showTabs={showingList || showingProfile}
        hideList={showingProfile}
        list={
          <MatchesListPane
            initialMatches={initialMatches}
            initialNextCursor={initialNextCursor}
          />
        }
      >
        {children}
      </ConversationLayout>
    </CurrentUserProvider>
  );
}
