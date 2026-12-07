"use client";
import { io, type Socket } from "socket.io-client";
import { SocketEligibility } from "./socketEligibility";
import { authGeneration, sessionJson } from "./authLifecycle";
import { clearFriendThread, friendHistoryCache, friendsListCache, matchPreviewCache, weeklyStatusCache } from "./pageCache";
const REALTIME_URL = process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:3000";
const eligibility = new SocketEligibility();
function enterSocket() { if (typeof document !== "undefined") eligibility.setVisible(document.visibilityState !== "hidden"); const release = eligibility.enter(); reconnectChatSocket(); return () => { release(); if (!eligibility.allowed()) stopChatSocket(); }; }
export function syncChatVisibility() {
  eligibility.setVisible(document.visibilityState !== "hidden");
  if (!eligibility.allowed()) stopChatSocket(); else reconnectChatSocket();
}
export function suspendChatSocket() { eligibility.setVisible(false); stopChatSocket(); }
export function enterDatingSocket() { return enterSocket(); }
export function enterFriendsSocket() { return enterSocket(); }
let socket: Socket | null = null, epoch = 0, retryUsed = false, forceNext = false, tokenFailed = false;
function unavailable() { window.dispatchEvent(new Event("cm-socket-unavailable")); }
export function reconnectChatSocket() { if (!eligibility.allowed()) return; retryUsed = false; forceNext = false; tokenFailed = false; getChatSocket().connect(); }
export function stopChatSocket() { epoch++; retryUsed = false; forceNext = false; socket?.disconnect(); if (typeof window !== "undefined") window.dispatchEvent(new Event("cm-socket-connected")); }
export function getChatSocket(): Socket {
  if (!socket) {
    socket = io(REALTIME_URL, { autoConnect: false, auth: async cb => {
      if (!eligibility.allowed()) { socket?.disconnect(); return; }
      const captured = epoch, generation = authGeneration(), force = forceNext; forceNext = false;
      try {
        const { response, json } = await sessionJson(`/api/auth/socket-token${force ? "?force=1" : ""}`);
        if (captured !== epoch || generation !== authGeneration()) return;
        if (!response.ok || !json?.success || typeof json.data?.accessToken !== "string") throw new Error("Token unavailable");
        tokenFailed = false; cb({ token: json.data.accessToken });
      } catch { if (captured === epoch && generation === authGeneration()) { tokenFailed = true; socket?.disconnect(); unavailable(); } }
    } });
    socket.on("connect", () => { retryUsed = false; window.dispatchEvent(new Event("cm-socket-connected")); });
    socket.on("friend_request:received", () => friendsListCache.clear());
    socket.on("friend_match:updated", (payload: { friendMatchId?: string } | null) => {
      friendsListCache.clear();
      if (payload?.friendMatchId) clearFriendThread(payload.friendMatchId);
    });
    socket.on("friend_message:new", (payload: { friendMatchId?: string } | null) => {
      friendsListCache.clear();
      if (payload?.friendMatchId) friendHistoryCache.delete(payload.friendMatchId);
    });
    socket.on("match:ended", () => {
      matchPreviewCache.clear();
      weeklyStatusCache.clear();
    });
    socket.on("message:new", () => matchPreviewCache.clear());
    socket.on("event:match_found", () => weeklyStatusCache.clear());
    socket.on("event:no_match", () => weeklyStatusCache.clear());
    socket.on("connect_error", (err: Error & { data?: { code?: string } }) => {
      if (!eligibility.allowed()) { socket?.disconnect(); return; }
      if (err.data?.code === "AUTH_ERROR" && !tokenFailed && !retryUsed) { retryUsed = true; forceNext = true; socket?.connect(); }
      else if (err.data?.code === "AUTH_ERROR") unavailable();
    });
  }
  return socket;
}
