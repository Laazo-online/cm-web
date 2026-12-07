"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { usePathname } from "next/navigation";
import { getChatSocket } from "@/lib/socket";
import {
  getWeeklyStatus,
  getWeeklyMatches,
  submitWeeklyAnswer,
} from "@/lib/weeklyEventApi";
import { WeeklyEventOwner } from "@/lib/weeklyEventOwner";
import { isFriendId } from "@/lib/friendsContracts";
import { useAccountGeneration } from "./useAccountGeneration";
import { rememberWeeklyStatus, weeklyStatusCache } from "@/lib/pageCache";
export function useWeeklyEvent(
  subject: string,
  resultsEnabled = false,
) {
  const questionsOpen = usePathname() === "/weekly-event/questions";
  const generation = useAccountGeneration(subject),
    owner = useMemo(
      () =>
        new WeeklyEventOwner(
          {
            read: () => getWeeklyStatus(subject),
            write: (week, q, c) => submitWeeklyAnswer(subject, week, q, c),
            matches: () => getWeeklyMatches(subject),
            resultsEnabled,
            remember: (data) => rememberWeeklyStatus(subject, generation, data),
            forget: () => weeklyStatusCache.clear(),
          },
          typeof window === "undefined" ? undefined : weeklyStatusCache.read(subject, generation),
        ),
      [subject, generation, resultsEnabled],
    );
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.serverSnapshot,
  );
  useEffect(() => {
    let active = true;
    const current = () => active && generation === authGeneration(),
      stop = owner.start(current, weeklyStatusCache.read(subject, generation)),
      socket = getChatSocket();
    const refresh = () => {
        if (current()) owner.invalidate();
      },
      revalidate = () => {
        if (current() && !owner.snapshot().loading) void owner.refresh(false);
      },
      visible = () => {
        if (document.visibilityState === "visible") revalidate();
      };
    const catchUp = window.setInterval(() => {
      if (navigator.onLine && !owner.snapshot().loading) visible();
    }, 60_000);
    const event = (raw: unknown) => {
      if (
        raw &&
        typeof raw === "object" &&
        isFriendId((raw as { eventWeekId?: unknown }).eventWeekId)
      )
        refresh();
    };
    const ended = (raw: unknown) => {
      if (
        raw &&
        typeof raw === "object" &&
        isFriendId((raw as { matchId?: unknown }).matchId)
      )
        refresh();
    };
    socket.on("connect", revalidate);
    socket.on("event:match_found", event);
    socket.on("event:no_match", event);
    socket.on("match:ended", ended);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("cm-account-updated", refresh);
    void Promise.resolve().then(() => {
      if (current() && !weeklyStatusCache.read(subject, generation)) revalidate();
    });
    return () => {
      stop();
      active = false;
      window.clearInterval(catchUp);
      socket.off("connect", revalidate);
      socket.off("event:match_found", event);
      socket.off("event:no_match", event);
      socket.off("match:ended", ended);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("cm-account-updated", refresh);
    };
  }, [generation, owner, subject]);
  useEffect(() => {
    if (questionsOpen && !owner.snapshot().verified && !owner.snapshot().loading) {
      void owner.refresh(false);
    }
  }, [questionsOpen, owner]);
  return { ...state, owner };
}
