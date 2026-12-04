"use client";
import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { ActivityHints } from "@/components/ActivityHints";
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
  children,
}: {
  viewer: FriendsViewer;
  children: ReactNode;
}) {
  return (
    <Context.Provider value={viewer}>
      <div className="min-h-dvh bg-(--fern-900) text-(--paper-dim)">
        <header className="border-b border-(--border-subtle) bg-(--fern-800) px-5 py-4">
          <nav
            aria-label="Friends navigation"
            className="mx-auto flex max-w-5xl flex-wrap items-center gap-5"
          >
            <Link href="/friends" className="text-2xl text-(--sand-300)">
              Friends
            </Link>
            <Link href="/friends/account" className="underline">
              Your account
            </Link>
            <Link href="/explore" className="underline">Explore</Link>
            <Link href="/activity" className="underline">Updates</Link>
            <Link href="/contact" className="underline">Feedback &amp; support</Link>
            <span className="ml-auto text-sm">
              {viewer.displayHandle ?? "Your Friends profile"}
            </span>
          </nav>
        </header>
        <ActivityHints subject={viewer.id} available={["active", "paused"].includes(viewer.status)} />
        {children}
      </div>
    </Context.Provider>
  );
}
