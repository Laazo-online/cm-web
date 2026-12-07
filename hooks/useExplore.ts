"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { exploreOwner } from "@/lib/exploreStore";
import { initialExploreState } from "@/lib/exploreOwner";
import { authGeneration } from "@/lib/authLifecycle";
import { enterFriendsSocket, getChatSocket } from "@/lib/socket";
import { isFriendId } from "@/lib/friendsContracts";
import { useAccountGeneration } from "./useAccountGeneration";
export function useExplore(subject: string) {
  const generation = useAccountGeneration(subject),
    [owner] = useState(() => exploreOwner(subject, generation));
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    // Browser-cached data is only available after hydration.
    () => initialExploreState,
  );
  useEffect(() => {
    let active = true;
    const current = () => active && generation === authGeneration(),
      stop = owner.start(current),
      socket = getChatSocket();
    const refresh = () => {
      if (current()) owner.invalidate();
    };
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const catchUp = window.setInterval(() => {
      if (navigator.onLine && !owner.snapshot().checking) visible();
    }, 60_000);
    const event = (p: unknown) => {
      if (
        p &&
        typeof p === "object" &&
        isFriendId((p as { friendMatchId?: unknown }).friendMatchId)
      )
        refresh();
    };
    socket.on("connect", refresh);
    socket.on("friend_match:updated", event);
    socket.on("friend_request:received", event);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("cm-account-updated", refresh);
    void Promise.resolve().then(() => {
      if (current()) void owner.refresh(false);
    });
    return () => {
      stop();
      active = false;
      window.clearInterval(catchUp);
      socket.off("connect", refresh);
      socket.off("friend_match:updated", event);
      socket.off("friend_request:received", event);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("cm-account-updated", refresh);
    };
  }, [owner, generation]);
  useEffect(() => {
    if (!state.restricted) return enterFriendsSocket();
  }, [state.restricted]);
  return { ...state, owner };
}
