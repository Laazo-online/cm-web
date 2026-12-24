"use client";
import { watchTyping } from "./peerTyping";
import { clearWarning, recordWarning } from "./datingWarnings";
import { validMessage } from "./chatRecovery";
import { io, type Socket } from "socket.io-client";
import { SocketEligibility } from "./socketEligibility";
import { authGeneration, sessionJson } from "./authLifecycle";
import { clearDatingThread, clearFriendThread, friendsListCache, matchPreviewCache, weeklyStatusCache } from "./pageCache";
const REALTIME_URL = process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:3000";
const eligibility = new SocketEligibility();
let socket: Socket | null = null;
let epoch = 0;
let retryUsed = false;
let forceNext = false;
let restartTimer: ReturnType<typeof setTimeout> | undefined;

function cancelRestart() {
  clearTimeout(restartTimer);
  restartTimer = undefined;
}

function disconnectTransport() {
  epoch++;
  cancelRestart();
  retryUsed = false;
  forceNext = false;
  socket?.disconnect();
}

export function stopChatSocket() {
  eligibility.setSession(null);
  disconnectTransport();
  if (socket) socket.sendBuffer.length = 0;
}

export function startChatSession() {
  eligibility.setSession(authGeneration());
  syncChatVisibility();
}

export function syncChatVisibility() {
  eligibility.setVisible(document.visibilityState !== "hidden");
  if (eligibility.allowed(authGeneration())) reconnectChatSocket();
  else disconnectTransport();
}

export function suspendChatSocket() {
  eligibility.setVisible(false);
  disconnectTransport();
}

function unavailable() {
  window.dispatchEvent(new Event("cm-socket-unavailable"));
}

export function reconnectChatSocket() {
  if (!eligibility.allowed(authGeneration())) return;
  const client = getChatSocket();
  if (client.active) return;
  retryUsed = false;
  forceNext = false;
  client.connect();
}
export function getChatSocket(): Socket {
  if (!socket) {
    const development = process.env.NODE_ENV === "development";
    socket = io(development ? undefined : REALTIME_URL, {
      ...(development && { path: "/cm-realtime", addTrailingSlash: false }),
      autoConnect: false, transports: ["polling", "websocket"], timeout: 10000, reconnectionDelayMax: 10000, auth: async cb => {
      if (!eligibility.allowed(authGeneration())) { socket?.disconnect(); return; }
      const captured = epoch, generation = authGeneration(), force = forceNext; forceNext = false;
      try {
        const { response, json } = await sessionJson(`/api/auth/socket-token${force ? "?force=1" : ""}`);
        if (captured !== epoch || generation !== authGeneration()) return;
        if (!response.ok || !json?.success || typeof json.data?.accessToken !== "string") throw new Error("Token unavailable");
        cb({ token: json.data.accessToken });
      } catch { if (captured === epoch && generation === authGeneration()) { socket?.disconnect(); unavailable(); } }
    } });
    socket.on("chat:foreground", (ack) => {
      if (typeof ack === "function") ack(document.visibilityState === "visible");
    });
    watchTyping(socket);
    socket.on("connect", () => { retryUsed = false; window.dispatchEvent(new Event("cm-socket-connected")); });
    socket.on("disconnect", cancelRestart);
    socket.on("system:reconnect-soon", () => {
      if (restartTimer !== undefined || !eligibility.allowed(authGeneration())) return;
      const generation = authGeneration();
      restartTimer = setTimeout(() => {
        restartTimer = undefined;
        if (generation !== authGeneration() || !eligibility.allowed(generation)) return;
        disconnectTransport();
        reconnectChatSocket();
      }, Math.random() * 3000);
    });
    socket.on("friend_request:received", () => friendsListCache.clear());
    socket.on("friend_match:updated", (payload: { friendMatchId?: string } | null) => {
      friendsListCache.clear();
      if (payload?.friendMatchId) clearFriendThread(payload.friendMatchId);
    });
    socket.on("match:ended", (payload: { matchId?: string } | null) => {
      if (payload?.matchId) clearDatingThread(payload.matchId);
      matchPreviewCache.clear();
      weeklyStatusCache.clear();
    });
    socket.on("match:dead_warning", (payload: unknown) => {
      if (eligibility.allowed(authGeneration())) recordWarning(payload);
    });
    socket.on("message:new", (payload) => {
      if (payload?.matchId && validMessage(payload, payload.matchId)) clearWarning(payload.matchId);
      matchPreviewCache.clear();
    });
    socket.on("event:match_found", () => weeklyStatusCache.clear());
    socket.on("event:no_match", () => weeklyStatusCache.clear());
    socket.on("connect_error", (err: Error & { data?: { code?: string } }) => {
      if (!eligibility.allowed(authGeneration())) { socket?.disconnect(); return; }
      if (err.data?.code === "AUTH_ERROR" && !retryUsed) { retryUsed = true; forceNext = true; socket?.connect(); }
      else if (err.data?.code === "AUTH_ERROR") unavailable();
    });
  }
  return socket;
}
