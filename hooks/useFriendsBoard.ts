"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { enterFriendsSocket, getChatSocket } from "@/lib/socket";
import { getFriends, changeFriendship } from "@/lib/friendsApi";
import { FriendsBoardOwner } from "@/lib/friendsBoard";
import { isFriendId } from "@/lib/friendsContracts";
import { useAccountGeneration } from "./useAccountGeneration";
export function useFriendsBoard(subject: string) {
  const generation = useAccountGeneration(subject),
    [owner] = useState(
      () =>
        new FriendsBoardOwner(subject, {
          read: () => getFriends(subject),
          write: (id, kind, reason, details) =>
            changeFriendship(subject, id, kind, reason, details),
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
      stop = owner.start(current);
    const socket = getChatSocket();
    const update = (payload: unknown) => {
      if (
        !current() ||
        !payload ||
        typeof payload !== "object" ||
        !isFriendId((payload as { friendMatchId?: unknown }).friendMatchId)
      )
        return;
      owner.invalidate();
    };
    const reload = () => {
      if (current()) owner.invalidate();
    };
    const visible = () => {
      if (document.visibilityState === "visible") reload();
    };
    socket.on("friend_request:received", update);
    socket.on("friend_match:updated", update);
    socket.on("connect", reload);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("cm-account-updated", reload);
    void Promise.resolve().then(() => {
      if (current()) void owner.refresh(false);
    });
    return () => {
      stop();
      active = false;
      socket.off("friend_request:received", update);
      socket.off("friend_match:updated", update);
      socket.off("connect", reload);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("cm-account-updated", reload);
    };
  }, [owner, generation]);
  useEffect(() => {
    if (!state.restricted) return enterFriendsSocket();
  }, [state.restricted]);
  return { ...state, owner };
}
