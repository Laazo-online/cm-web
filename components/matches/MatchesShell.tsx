"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { enterDatingSocket } from "@/lib/socket";
import { CurrentUserProvider } from "./CurrentUserContext";
import { ProfileAvatarButton } from "./ProfileAvatarButton";
import { LeftRail } from "./LeftRail";
import { NavRail } from "./NavRail";
import { MatchesListPane } from "./MatchesListPane";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// Owns everything interactive under /matches: navigation (a persistent
// icon NavRail on desktop, an avatar-click LeftRail drawer on mobile — see
// NavRail's own comment for why they diverge), and the desktop-two-pane /
// mobile-single-pane toggle. See the design doc's Responsive Behavior
// section for why both panes stay mounted at all times (so useMatches'
// socket listeners keep running even while a thread/profile/review page
// is showing full-screen on mobile) and only visibility is toggled via
// CSS.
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
  const [railOpen, setRailOpen] = useState(false);
  const pathname = usePathname();
  const showingList = pathname === "/matches";

  return (
    <CurrentUserProvider me={me}>
      <div className="relative flex h-dvh w-full overflow-hidden bg-(--fern-900)">
        <div className="lg:hidden">
          <ProfileAvatarButton onClick={() => setRailOpen(true)} />
          <LeftRail friendsCompleted={friendsCompleted} open={railOpen} onClose={() => setRailOpen(false)} />
        </div>
        <NavRail friendsCompleted={friendsCompleted} />
        <div
          className={`h-full w-full flex-col bg-(--fern-800) lg:flex lg:w-93 lg:flex-none lg:border-r lg:border-(--border-strong) ${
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
          className={`h-full min-w-0 flex-1 pt-16 lg:flex lg:pt-0 ${
            showingList ? "hidden" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </CurrentUserProvider>
  );
}
