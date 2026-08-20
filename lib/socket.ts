"use client";

import { io, type Socket } from "socket.io-client";

// Same host as CM_SERVER_URL — cm-server mounts Hono and Socket.IO on the
// same Bun.serve instance (apps/server/src/index.ts), there is no separate
// realtime process/port to fall back to.
const REALTIME_URL =
  process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:3000";

let socket: Socket | null = null;
// Set by the auth callback below on every attempt — lets the
// connect_error handler tell "the token we sent was rejected" apart from
// "we couldn't even get a token to send" (e.g. the refresh token itself
// is also expired). See the connect_error handler's own comment.
let lastTokenFetchFailed = false;

async function fetchSocketToken(): Promise<string> {
  const response = await fetch("/api/auth/socket-token");
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new Error("Could not authenticate realtime connection.");
  }
  return json.data.accessToken as string;
}

// Lazy singleton, mirrors cm-app's lib/socket.ts. auth is a callback so a
// rotated/refreshed token is picked up fresh on every (re)connect instead
// of being captured once at creation time. Connection lifecycle
// (connect()/disconnect()) is owned centrally by AuthProvider — see
// hooks/useAuth.tsx — not by this module or any individual hook.
export function getChatSocket(): Socket {
  if (!socket) {
    socket = io(REALTIME_URL, {
      autoConnect: false,
      auth: async (cb) => {
        try {
          const accessToken = await fetchSocketToken();
          lastTokenFetchFailed = false;
          cb({ token: accessToken });
        } catch {
          lastTokenFetchFailed = true;
          cb({ token: "" });
        }
      },
    });

    // An AUTH_ERROR handshake rejection means the token that was just
    // sent will never succeed on its own — not a transient failure worth
    // sitting through socket.io-client's normal (multi-second) backoff
    // schedule for. Since the auth callback above re-fetches a fresh
    // token on every single connection attempt, the fix is usually just
    // "try again now" rather than waiting — see cm-server's docs/API.md →
    // Connection auth for why AUTH_ERROR is the one connect_error that
    // should skip normal backoff. But only when a fresh token was
    // actually obtained: if the fetch itself failed (lastTokenFetchFailed
    // — e.g. the refresh token is also expired), an immediate retry would
    // just spin in a tight loop against the same failure and hammer the
    // realtime server's rate-limited handshake endpoint. Falling through
    // to normal backoff in that case gives the session a chance to
    // recover (e.g. re-authenticating in another tab) instead.
    socket.on("connect_error", (err: Error & { data?: { code?: string } }) => {
      if (err.data?.code === "AUTH_ERROR" && !lastTokenFetchFailed) {
        socket?.connect();
      }
    });
  }
  return socket;
}
