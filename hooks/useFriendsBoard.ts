"use client";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { enterFriendsSocket, getChatSocket } from "@/lib/socket";
import { getFriends, changeFriendship } from "@/lib/friendsApi";
import { FriendsBoardOwner } from "@/lib/friendsBoard";
import { isFriendId } from "@/lib/friendsContracts";
import { validFriendMessage } from "@/lib/friendChatApi";
import { retainFriendRoom } from "@/lib/friendSocket";
import { useAccountGeneration } from "./useAccountGeneration";
import { clearFriendThread, friendsListCache } from "@/lib/pageCache";

export function useFriendsBoard(subject: string, joinRooms = true) {
  const generation = useAccountGeneration(subject),
    owner = useMemo(
      () =>
        new FriendsBoardOwner(
          subject,
          {
            read: () => getFriends(subject),
            write: (id, kind, reason, details) => {
              clearFriendThread(id);
              return changeFriendship(subject, id, kind, reason, details);
            },
            remember: (data) => friendsListCache.write(subject, generation, data),
            forget: () => friendsListCache.clear(),
          },
          typeof window === "undefined" ? undefined : friendsListCache.read(subject, generation),
        ),
      [subject, generation],
    );
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.serverSnapshot,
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
      const change = payload as { friendMatchId: string; status?: unknown };
      if (["ended", "blocked", "expired", "rejected"].includes(String(change.status)))
        owner.remove(change.friendMatchId);
      else owner.invalidate();
    };
    const reload = () => {
      if (current()) owner.invalidate();
    };
    const message = (value: unknown) => {
      if (!current()) return;
      const id = (value as { friendMatchId?: unknown } | null)?.friendMatchId;
      if (
        typeof id === "string" &&
        owner.snapshot().data?.matches.some((m) => m.id === id) &&
        validFriendMessage(value, id)
      )
        owner.invalidate();
    };
    const visible = () => {
      if (document.visibilityState === "visible") reload();
    };
    const catchUp = window.setInterval(() => {
      if (navigator.onLine && !owner.snapshot().loading) visible();
    }, 60_000);
    socket.on("friend_request:received", update);
    socket.on("friend_match:updated", update);
    socket.on("connect", reload);
    socket.on("friend_message:new", message);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("cm-account-updated", reload);
    void Promise.resolve().then(() => {
      if (current()) void owner.refresh(false);
    });
    return () => {
      stop();
      active = false;
      window.clearInterval(catchUp);
      socket.off("friend_request:received", update);
      socket.off("friend_match:updated", update);
      socket.off("connect", reload);
      socket.off("friend_message:new", message);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("cm-account-updated", reload);
    };
  }, [owner, generation]);
  useEffect(() => {
    if (!state.restricted) return enterFriendsSocket();
  }, [state.restricted]);
  const roomIds =
    joinRooms && state.verified
      ? (state.data?.matches
          .map((m) => m.id)
          .sort()
          .join("|") ?? "")
      : "";
  useEffect(() => {
    if (!roomIds || generation !== authGeneration()) return;
    const socket = getChatSocket(),
      leases = roomIds.split("|").map((id) => retainFriendRoom(socket, id));
    const join = () => {
      if (generation === authGeneration())
        for (const lease of leases) lease.join();
    };
    socket.on("connect", join);
    join();
    return () => {
      socket.off("connect", join);
      for (const lease of leases) lease.release();
    };
  }, [roomIds, generation]);
  return { ...state, owner };
}
