import { useSyncExternalStore } from "react";
import type { Socket } from "socket.io-client";

type Mode = "dating" | "friends";
const active = new Map<string, { sender: string; timer: ReturnType<typeof setTimeout> }>();
const listeners = new Set<() => void>();
function notify() {
  for (const listener of listeners) listener();
}
function clear(key: string) {
  const entry = active.get(key);
  if (!entry) return;
  clearTimeout(entry.timer);
  active.delete(key);
  notify();
}
export function watchTyping(socket: Socket) {
  function bind(mode: Mode, prefix: string, field: string, messageEvent: string) {
    socket.on(prefix + ":start", payload => {
      const id = payload?.[field];
      if (typeof id !== "string" || typeof payload.userId !== "string" || !socket.connected) return;
      const key = mode + ":" + id + ":" + payload.userId;
      clearTimeout(active.get(key)?.timer);
      active.set(key, { sender: payload.userId, timer: setTimeout(() => clear(key), 7000) });
      notify();
    });
    function stop(id: string, sender: string) {
      const key = mode + ":" + id + ":" + sender;
      if (sender && active.get(key)?.sender === sender) clear(key);
    }
    socket.on(prefix + ":stop", payload => stop(payload?.[field], payload?.userId));
    socket.on(messageEvent, payload => stop(payload?.[field], payload?.senderUserId));
  }
  bind("dating", "typing", "matchId", "message:new");
  bind("friends", "friend_typing", "friendMatchId", "friend_message:new");
  socket.on("disconnect", () => { for (const key of active.keys()) clear(key); });
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function usePeerTyping(mode: Mode, id: string, viewer: string) {
  return useSyncExternalStore(subscribe, () => {
    const prefix = mode + ":" + id + ":";
    for (const [key, entry] of active) {
      if (key.startsWith(prefix) && entry.sender !== viewer) return true;
    }
    return false;
  }, () => false);
}
