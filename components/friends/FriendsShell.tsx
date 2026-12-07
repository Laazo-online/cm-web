"use client";
import { createContext, useContext, type ReactNode } from "react";
import { ConversationLayout } from "../chat/ConversationLayout";
import { FriendsBoard } from "./FriendsBoard";
import { FriendsBoardProvider } from "./FriendsBoardContext";
import { isFriendId } from "@/lib/friendsContracts";
import { ModeTabs } from "../ModeTabs";
import { usePathname, useSearchParams } from "next/navigation";
import { NavRail } from "../matches/NavRail";
export interface FriendsViewer {
  id: string;
  displayHandle: string | null;
  status: "active" | "paused" | "suspended" | "deleted";
}
const Context = createContext<FriendsViewer | null>(null);
export function useFriendsViewer() {
  const value = useContext(Context);
  if (!value) throw Error("Friends account is unavailable.");
  return value;
}
export function FriendsShell({
  viewer,
  dating,
  friends,
  children,
}: {
  viewer: FriendsViewer;
  dating: boolean;
  friends: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  if (path !== "/explore") {
    return (
      <Context.Provider value={viewer}>
        <FriendsConversations viewer={viewer} dating={dating} friends={friends}>
          {children}
        </FriendsConversations>
      </Context.Provider>
    );
  }
  return (
    <Context.Provider value={viewer}>
      <div className="flex h-dvh overflow-hidden bg-(--bg) text-(--text)">
        <NavRail
          dating={dating}
          friendsCompleted={friends}
          account={friends ? "/friends/account" : "/matches/profile"}
        />
        <ModeTabs
          friends={friends}
          dating={dating}
          account={friends ? "/friends/account" : "/matches/profile"}
        />
        <div className="min-w-0 flex-1 pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-0">
          {children}
        </div>
      </div>
    </Context.Provider>
  );
}

function FriendsConversations({
  viewer,
  dating,
  friends,
  children,
}: {
  viewer: FriendsViewer;
  dating: boolean;
  friends: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const query = useSearchParams();
  const showingList = path === "/friends";
  const showingAccount = path === "/friends/account";
  const requestedId = showingList ? query.get("requestId") : null;
  const threadProfile = query.get("profile") === "1" ? path.match(/^\/friends\/([^/]+)$/)?.[1] : undefined;
  const requestedFriendship = showingList ? query.get("friendshipId") : threadProfile ?? null;
  const requestId = isFriendId(requestedId) ? requestedId : undefined;
  const friendshipId = isFriendId(requestedFriendship)
    ? requestedFriendship
    : undefined;

  const layout = (
    <ConversationLayout
      dating={dating}
      friends={friends}
      account="/friends/account"
      showingList={showingList}
      showTabs={showingList || showingAccount}
      hideList={showingAccount}
      list={
        !showingAccount && (
          <FriendsBoard
            key={requestId ?? friendshipId ?? viewer.id}
            viewer={viewer}
            requestId={requestId}
            friendshipId={friendshipId}
          />
        )
      }
    >
      {children}
    </ConversationLayout>
  );
  if (showingAccount || !["active", "paused"].includes(viewer.status))
    return layout;
  return (
    <FriendsBoardProvider subject={viewer.id}>{layout}</FriendsBoardProvider>
  );
}
