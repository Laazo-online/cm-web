"use client";
import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ModeTabs } from "../ModeTabs";
import { NavRail } from "../matches/NavRail";
import { useWeeklyEvent } from "@/hooks/useWeeklyEvent";
export interface WeeklyViewer {
  id: string;
  displayHandle: string | null;
  status: string;
  profileStatus: string;
  datingCompleted: boolean;
  accountHref: string;
  friendsCompleted: boolean;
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
  const inQuestions = usePathname() === "/weekly-event/questions";
  const navigation = {
    dating: viewer.datingCompleted,
    account: viewer.accountHref,
  };
  return (
    <div className="flex h-dvh bg-(--bg) text-(--paper-dim)">
      <NavRail {...navigation} friendsCompleted={viewer.friendsCompleted} />
      {!inQuestions && (
        <ModeTabs {...navigation} friends={viewer.friendsCompleted} />
      )}
      <div
        className={`min-w-0 flex-1 overflow-y-auto ${inQuestions ? "pb-[env(safe-area-inset-bottom)]" : "pb-[calc(88px+env(safe-area-inset-bottom))] lg:pb-0"}`}
      >
        {!["active", "paused"].includes(viewer.status) ? (
          <main className="mx-auto max-w-3xl space-y-4 p-6">
            <p role="alert">Your account is unavailable.</p>
            <Link href="/activity" className="underline">
              Updates
            </Link>
            <Link href="/contact" className="underline">
              Feedback &amp; support
            </Link>
            <Link href={viewer.accountHref} className="underline">
              Review your account or sign out
            </Link>
          </main>
        ) : !viewer.datingCompleted ? (
          <main className="mx-auto max-w-3xl space-y-4 p-6">
            <h1 className="text-3xl">Weekly event</h1>
            <p>
              Weekly events are part of Dating. Set up your Dating profile to get started.
            </p>
            <Link className="underline" href={viewer.accountHref}>
              Set up Dating from your account
            </Link>
          </main>
        ) : (
          <AvailableWeekly viewer={viewer}>{children}</AvailableWeekly>
        )}
      </div>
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
  const state = useWeeklyEvent(viewer.id);
  if (state.data?.state === "not_eligible") {
    return (
      <main className="mx-auto w-full max-w-[600px] px-6 pt-12 pb-8 text-(--text)">
        <h1 className="text-[44px] leading-[48px] tracking-[-1px]">Weekly Event</h1>
        <p className="mt-11 flex gap-3 text-lg leading-[26px] text-(--text-muted)">
          <span aria-hidden className="mt-[9px] size-2 shrink-0 rounded-full bg-(--accent)" />
          You can join once you’re in the dating pool. We let people into the pool gradually so everyone has a fair chance to match.
        </p>
        <button disabled className="lz-primary mt-8 min-h-14 w-full rounded-full px-6 font-semibold disabled:opacity-50">
          Waiting for pool access
        </button>
      </main>
    );
  }
  return (
    <Context.Provider value={{ ...state, viewer }}>{children}</Context.Provider>
  );
}
