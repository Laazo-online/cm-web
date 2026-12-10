"use client";

import { type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CurrentUserProvider } from "./CurrentUserContext";
import { ConversationLayout } from "../chat/ConversationLayout";
import { MatchesListPane } from "./MatchesListPane";
import type { OnboardingStatus } from "@/lib/onboarding";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// Keep the list mounted so realtime previews update while a conversation is open.
export function MatchesShell({
  me,
  pitchRecovery,
  initialMatches,
  initialNextCursor,
  children,
  friendsCompleted,
}: {
  friendsCompleted: boolean;
  me: Me;
  pitchRecovery?: OnboardingStatus["pitchRecovery"];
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
            pitchRecovery={pitchRecovery}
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
