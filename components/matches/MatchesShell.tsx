"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CurrentUserProvider } from "./CurrentUserContext";
import { ProfileAvatarButton } from "./ProfileAvatarButton";
import { LeftRail } from "./LeftRail";
import { MatchesListPane } from "./MatchesListPane";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// Owns everything interactive under /matches: the profile avatar and its
// left-rail overlay/drawer, and the desktop-two-pane /
// mobile-single-pane toggle. See the design doc's Responsive Behavior
// section for why both panes stay mounted at all times (so useMatches'
// socket listeners keep running even while a thread/profile/review page
// is showing full-screen on mobile) and only visibility is toggled via
// CSS.
export function MatchesShell({
  me,
  initialMatches,
  children,
}: {
  me: Me;
  initialMatches: MatchListItem[];
  children: ReactNode;
}) {
  const [railOpen, setRailOpen] = useState(false);
  const pathname = usePathname();
  const showingList = pathname === "/matches";

  return (
    <CurrentUserProvider me={me}>
      <div className="relative flex h-dvh w-full overflow-hidden bg-(--fern-800)">
        <ProfileAvatarButton onClick={() => setRailOpen(true)} />
        {railOpen && <LeftRail onClose={() => setRailOpen(false)} />}
        <div
          className={`h-full w-full flex-col pt-16 lg:flex lg:w-[360px] lg:flex-none lg:border-r lg:border-(--border-subtle) lg:pt-0 ${
            showingList ? "flex" : "hidden"
          }`}
        >
          <MatchesListPane
            initialMatches={initialMatches}
            initialWaitlisted={me.waitlisted}
            initialAdmissionStatus={me.admissionStatus}
          />
        </div>
        <div
          className={`h-full min-w-0 flex-1 lg:flex ${
            showingList ? "hidden" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </CurrentUserProvider>
  );
}
