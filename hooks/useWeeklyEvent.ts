"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { enterDatingSocket, getChatSocket } from "@/lib/socket";
import {
  getWeeklyStatus,
  getWeeklyMatches,
  submitWeeklyAnswer,
} from "@/lib/weeklyEventApi";
import { WeeklyEventOwner } from "@/lib/weeklyEventOwner";
import { isFriendId } from "@/lib/friendsContracts";
import { useAccountGeneration } from "./useAccountGeneration";
export function useWeeklyEvent(
  subject: string,
  resultsEnabled = false,
  transport = false,
) {
  const generation = useAccountGeneration(subject),
    [owner] = useState(
      () =>
        new WeeklyEventOwner({
          read: () => getWeeklyStatus(subject),
          write: (week, q, c) => submitWeeklyAnswer(subject, week, q, c),
          matches: () => getWeeklyMatches(subject),
          resultsEnabled,
        }),
    );
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.snapshot,
  );
  useEffect(() => {
    let active = true;
    const current = () => active && generation === authGeneration(),
      stop = owner.start(current),
      socket = getChatSocket();
    const refresh = () => {
        if (current()) owner.invalidate();
      },
      visible = () => {
        if (document.visibilityState === "visible") refresh();
      };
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
    socket.on("connect", refresh);
    socket.on("event:match_found", event);
    socket.on("event:no_match", event);
    socket.on("match:ended", ended);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("cm-account-updated", refresh);
    void Promise.resolve().then(() => {
      if (current()) void owner.refresh(false);
    });
    return () => {
      stop();
      active = false;
      socket.off("connect", refresh);
      socket.off("event:match_found", event);
      socket.off("event:no_match", event);
      socket.off("match:ended", ended);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("cm-account-updated", refresh);
    };
  }, [generation, owner]);
  useEffect(() => {
    if (transport && !state.restricted) return enterDatingSocket();
  }, [transport, state.restricted]);
  return { ...state, owner };
}
