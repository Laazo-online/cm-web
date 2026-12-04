"use client";
import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { ActivityHints } from "@/components/ActivityHints";
import { useWeeklyEvent } from "@/hooks/useWeeklyEvent";
export interface WeeklyViewer {
  id: string;
  displayHandle: string | null;
  status: string;
  profileStatus: string;
  datingCompleted: boolean;
  accountHref: string;
  backHref: string;
}
const Context = createContext<
  (ReturnType<typeof useWeeklyEvent> & { viewer: WeeklyViewer }) | null
>(null);
export function useWeeklyContext() {
  const value = useContext(Context);
  if (!value) throw Error("Weekly event account is unavailable.");
  return value;
}
export function WeeklyShell({
  viewer,
  children,
}: {
  viewer: WeeklyViewer;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-(--fern-900) text-(--paper-dim)">
      <header className="border-b border-(--border-subtle) bg-(--fern-800) p-5">
        <nav
          aria-label="Weekly event navigation"
          className="mx-auto flex max-w-4xl flex-wrap items-center gap-5"
        >
          <Link href={viewer.backHref} className="underline">
            Back to{" "}
            {viewer.backHref === "/matches"
              ? "Matches"
              : viewer.backHref === "/friends"
                ? "Friends"
                : "setup"}
          </Link>
          <Link href="/weekly-event" className="text-xl text-(--sand-300)">
            Weekly event
          </Link>
          <Link href="/activity" className="underline">Updates</Link>
          <Link href="/contact" className="underline">Feedback &amp; support</Link>
          <Link href={viewer.accountHref} className="ml-auto underline">
            Your account
          </Link>
        </nav>
      </header>
      <ActivityHints subject={viewer.id} available={["active", "paused"].includes(viewer.status) && viewer.datingCompleted} />
      {!["active", "paused"].includes(viewer.status) ? (
        <main className="mx-auto max-w-3xl space-y-4 p-6">
          <p role="alert">Your account is unavailable.</p>
          <Link href="/activity" className="underline">Updates</Link>
          <Link href="/contact" className="underline">Feedback &amp; support</Link>
          <Link href={viewer.accountHref} className="underline">
            Review your account or sign out
          </Link>
        </main>
      ) : !viewer.datingCompleted ? (
        <main className="mx-auto max-w-3xl space-y-4 p-6">
          <h1 className="text-3xl">Weekly event</h1>
          <p>
            Finish Dating setup to use weekly events. Friends and Explore remain
            available separately.
          </p>
          <Link className="underline" href={viewer.accountHref}>
            Set up Dating from your account
          </Link>
        </main>
      ) : (
        <AvailableWeekly viewer={viewer}>{children}</AvailableWeekly>
      )}
    </div>
  );
}
function AvailableWeekly({
  viewer,
  children,
}: {
  viewer: WeeklyViewer;
  children: ReactNode;
}) {
  const state = useWeeklyEvent(viewer.id, true, true);
  return (
    <Context.Provider value={{ ...state, viewer }}>{children}</Context.Provider>
  );
}
