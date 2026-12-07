"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useFriendsBoard } from "@/hooks/useFriendsBoard";

const Context = createContext<ReturnType<typeof useFriendsBoard> | null>(null);

export function FriendsBoardProvider({
  subject,
  children,
}: {
  subject: string;
  children: ReactNode;
}) {
  const state = useFriendsBoard(subject);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function useFriendsBoardState() {
  const state = useContext(Context);
  if (!state) throw new Error("Friends conversations are unavailable.");
  return state;
}
