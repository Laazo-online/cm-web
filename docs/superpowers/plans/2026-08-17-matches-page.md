# cm-web Matches + Chat Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build cm-web's first post-onboarding surface — a desktop-native, phone-browser-compatible matches list + realtime chat thread, with a profile-triggered left rail, matching cm-app's fern/sand product identity and functional behavior.

**Architecture:** Next.js App Router, server-rendered auth guard + initial data fetch per route (mirroring the existing onboarding pages), client hooks (`useMatches`, `useChat`) owning Socket.IO state on top of a lazy singleton socket client. A new generic authenticated GET proxy (`/api/cm/[...path]`) keeps the httpOnly-cookie access token server-side for all HTTP calls; a narrow `/api/auth/socket-token` endpoint is the one deliberate exception, feeding the browser-held token Socket.IO's handshake structurally requires.

**Tech Stack:** Next.js 16 / React 19 / TypeScript, Tailwind v4 (existing `--fern-*`/`--sand-*` CSS variables), `socket.io-client` (new dependency).

**Spec:** `docs/superpowers/specs/2026-08-17-web-chat-page-design.md`

## Global Constraints

- No test runner exists in cm-web (no Jest/testing-library) — per the spec's own Testing section, this is the current state of the repo, not a gap this feature introduces. Every task's verification step is therefore `npx tsc --noEmit` (added as `npm run typecheck` in Task 1) plus a concrete manual browser check, not an automated test. Do not introduce a test framework as a side effect of this plan.
- Reuse `--fern-800/700/600`, `--sand-500/400/300`, `--paper-dim`, `--danger`/`--danger-bg`, `--border-subtle` CSS variables from `app/globals.css` and the `--font-lz-sans`/`--font-lz-heading`/`--font-lz-mono` font variables. No new colors, no gradients.
- Layering: `app/**` (route composition, SSR auth + fetch) → `components/**` (presentational, no fetch/socket calls) → `hooks/**` (state + socket wiring) → `lib/**` (thin clients, no React).
- Every authenticated HTTP call from client code goes through `/api/cm/[...path]` (never a direct browser→cm-server fetch). The only browser-held cm-server credential is the one returned by `/api/auth/socket-token`, used exclusively for the Socket.IO handshake, held only in memory.
- Match/error copy for the four matches-list states must be **verbatim** from cm-app's `app/(tabs)/matches.tsx`:
  - Paused banner: "Your profile has been paused. Check the profile section for more details."
  - Paused empty state: "Matching is on hold." / "Reactivate your profile from the profile section to start matching again."
  - Pending clearance: "You're on the waiting list." / "Invite more of your friends from your university to make the process faster." *(apostrophes are U+2019 curly quotes, not straight `'`)*
  - Waitlisted: "You're in line." / "Matches are handed out fairly, a few at a time. Yours is on its way - we'll nudge you the moment it lands."
  - Default: "Nothing yet - good." / "We match slowly and on purpose. When someone appears here, they were picked for you - not for everyone."
- All new client components that use hooks, state, or browser APIs must start with `"use client"`. All new route files (`layout.tsx`, `page.tsx` under `app/matches/`) are Server Components (no `"use client"`) — they only do auth guarding and data fetching, then hand off to a client component.

---

### Task 1: Dependencies, typecheck script, realtime env var

**Files:**
- Modify: `package.json`
- Modify: `.env.example`

**Interfaces:**
- Produces: `npm run typecheck` script (`tsc --noEmit`), `socket.io-client` available as a dependency, `NEXT_PUBLIC_REALTIME_URL` documented env var.

- [ ] **Step 1: Install the dependency**

Run: `npm install socket.io-client`

- [ ] **Step 2: Add the typecheck script**

In `package.json`, add to `"scripts"` (alongside the existing `dev`/`build`/`start`/`lint`):

```json
"typecheck": "tsc --noEmit"
```

- [ ] **Step 3: Document the realtime URL env var**

Append to `.env.example`:

```
# Public — base URL of cm-server's realtime (Socket.IO) process. Browser
# connects here directly for chat; see lib/socket.ts.
NEXT_PUBLIC_REALTIME_URL=http://localhost:3001
```

Add the same key with the same value to your local `.env.local` so `npm run dev` can actually reach the realtime server.

- [ ] **Step 4: Verify**

Run: `npm run typecheck`
Expected: passes with no errors (nothing has changed yet besides the script itself).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json .env.example
git commit -m "chore: add socket.io-client, typecheck script, realtime env var"
```

---

### Task 2: Socket-token endpoint

**Files:**
- Create: `app/api/auth/socket-token/route.ts`

**Interfaces:**
- Consumes: `getValidAccessToken()` from `lib/server/session.ts` (existing).
- Produces: `GET /api/auth/socket-token` → `{ success: true, data: { accessToken: string } }` or `{ success: false, error: string }` (401).

- [ ] **Step 1: Write the route handler**

```ts
import { NextResponse } from "next/server";
import { getValidAccessToken } from "@/lib/server/session";

// The one deliberate exception to "access token never reaches the
// browser" — Socket.IO's handshake auth payload is evaluated by
// socket.io-client running in the tab, so there's no server-proxy step
// available the way there is for a normal HTTP fetch. See lib/socket.ts
// for the client that calls this, and the design doc's Data & auth layer
// section for the full reasoning.
export async function GET(): Promise<NextResponse> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }
  return NextResponse.json({ success: true, data: { accessToken } });
}
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev`, log in through the existing auth flow in a browser, then visit `http://localhost:3030/api/auth/socket-token` directly.
Expected: JSON body `{"success":true,"data":{"accessToken":"..."}}`.

Then open a private/incognito window (no session) and visit the same URL.
Expected: `{"success":false,"error":"Not authenticated."}` with a 401 status (visible in the Network tab).

- [ ] **Step 3: Commit**

```bash
git add app/api/auth/socket-token/route.ts
git commit -m "feat: add socket-token endpoint for browser-held realtime auth"
```

---

### Task 3: Socket.IO client singleton

**Files:**
- Create: `lib/socket.ts`

**Interfaces:**
- Consumes: `GET /api/auth/socket-token` (Task 2), `NEXT_PUBLIC_REALTIME_URL` (Task 1).
- Produces: `getChatSocket(): Socket` — lazy singleton, `autoConnect: false`. Connection lifecycle (connect/disconnect) is NOT owned here — see Task 4.

- [ ] **Step 1: Write the client**

```ts
"use client";

import { io, type Socket } from "socket.io-client";

const REALTIME_URL =
  process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:3001";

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
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck` — expect pass.

- [ ] **Step 3: Commit**

```bash
git add lib/socket.ts
git commit -m "feat: add lazy Socket.IO client singleton"
```

---

### Task 4: Wire socket connection lifecycle into AuthProvider

**Files:**
- Modify: `hooks/useAuth.tsx`

**Interfaces:**
- Consumes: `getChatSocket()` (Task 3).
- Produces: socket connects automatically once `isAuthenticated` is true, disconnects when it becomes false (covers logout and a failed session check) — no hook or component calls `.connect()`/`.disconnect()` itself.

- [ ] **Step 1: Add the import**

In `hooks/useAuth.tsx`, add near the top with the other imports:

```ts
import { getChatSocket } from "@/lib/socket";
```

- [ ] **Step 2: Add the lifecycle effect**

Inside `AuthProvider`, directly after the existing session-check `useEffect` (the one that calls `/api/auth/session`), add a new effect:

```ts
  useEffect(() => {
    if (loading) return;
    const socket = getChatSocket();
    if (isAuthenticated) {
      if (!socket.connected) socket.connect();
    } else if (socket.connected) {
      socket.disconnect();
    }
  }, [isAuthenticated, loading]);
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev`, log in, open the browser's Network tab (WS filter) or console and confirm a WebSocket connection attempt to `NEXT_PUBLIC_REALTIME_URL` appears (it may fail to authenticate at this point since `/matches` doesn't exist yet — that's fine, just confirm the connection attempt fires on login and stops after logout).

- [ ] **Step 4: Commit**

```bash
git add hooks/useAuth.tsx
git commit -m "feat: connect/disconnect realtime socket from AuthProvider"
```

---

### Task 5: Generic authenticated GET proxy

**Files:**
- Create: `app/api/cm/[...path]/route.ts`

**Interfaces:**
- Consumes: `getValidAccessToken()`, `cmServerAuthedRequest()` (existing, `lib/server/cmServer.ts`).
- Produces: `GET /api/cm/<any-cm-server-path>?<query>` → proxies to `cm-server`'s `/<any-cm-server-path>?<query>` with the caller's access token attached server-side, returns the same `{success, data}`/`{success, error}` envelope.

- [ ] **Step 1: Write the route handler**

```ts
import { NextRequest, NextResponse } from "next/server";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { getValidAccessToken } from "@/lib/server/session";

// Generic authenticated GET proxy for any cm-server endpoint this app's
// client code needs to call directly (matches, messages, pitch, reveal
// status/photos, users/me) — same shape as
// app/api/onboarding/[...path]/route.ts, but GET-only: every HTTP
// endpoint this feature needs is a GET per cm-server's docs/API.md (chat
// send, reveal, unmatch/block/report are all Socket.IO commands, not
// HTTP).
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  const { path } = await context.params;
  const search = request.nextUrl.search;

  try {
    const data = await cmServerAuthedRequest(`/${path.join("/")}${search}`, {
      method: "GET",
      accessToken,
    });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    if (err instanceof CmServerError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { success: false, error: "Something went wrong." },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev`, log in, visit `http://localhost:3030/api/cm/users/me`.
Expected: JSON body matching cm-server's `GET /users/me` shape (`{"success":true,"data":{"id":"...","displayHandle":"...",...}}`).

- [ ] **Step 3: Commit**

```bash
git add app/api/cm/[...path]/route.ts
git commit -m "feat: add generic authenticated GET proxy for cm-server"
```

---

### Task 6: Client-side matches + chat API wrappers and types

**Files:**
- Create: `lib/cmClient.ts`
- Create: `lib/matchesApi.ts`
- Create: `lib/chatApi.ts`

**Interfaces:**
- Produces:
  - `lib/cmClient.ts`: `cmGet<T>(path: string): Promise<T>` (throws `Error` with a user-facing message on failure).
  - `lib/matchesApi.ts`: types `AdmissionStatus`, `OtherParticipant`, `MatchListItem`, `MatchPreview`, `Me`; functions `getMatches(): Promise<{matches: MatchListItem[]; nextCursor: string | null}>`, `getMe(): Promise<Me>`.
  - `lib/chatApi.ts`: types `Message`, `MessagePage`, `PitchCardData`, `RevealStatus`, `RevealedPhoto`; functions `getMatchMessages(matchId, opts?): Promise<MessagePage>`, `getPitch(matchId): Promise<PitchCardData | null>`, `getRevealStatus(matchId): Promise<RevealStatus>`, `getRevealedPhotos(matchId): Promise<{photos: RevealedPhoto[]; expiresIn: number}>`.

- [ ] **Step 1: Write the shared fetch helper**

```ts
// lib/cmClient.ts
// Client-side counterpart to lib/server/cmServer.ts's envelope handling —
// every browser-triggered call to cm-server goes through /api/cm/*
// (Task 5's proxy), never a direct browser->cm-server fetch.
export async function cmGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api/cm/${path}`);
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new Error(
      typeof json?.error === "string" ? json.error : "Something went wrong.",
    );
  }
  return json.data as T;
}
```

- [ ] **Step 2: Write the matches API client**

```ts
// lib/matchesApi.ts
import { cmGet } from "./cmClient";

export type AdmissionStatus =
  | "on_pause"
  | "pending_admission"
  | "pending_clearance"
  | "admitted";

export interface OtherParticipant {
  displayHandle: string;
  pitch: string;
  funFact: string | null;
}

export interface MatchListItem {
  id: string;
  status: "active" | "ended" | "blocked" | "expired";
  createdAt: string;
  otherParticipant: OtherParticipant | null;
}

export interface MatchPreview {
  content: string;
  senderUserId: string;
  createdAt: string;
}

export interface Me {
  id: string;
  displayHandle: string;
  waitlisted: boolean;
  admissionStatus: AdmissionStatus;
}

export function getMatches(): Promise<{
  matches: MatchListItem[];
  nextCursor: string | null;
}> {
  return cmGet("matches?status=active");
}

export function getMe(): Promise<Me> {
  return cmGet("users/me");
}
```

- [ ] **Step 3: Write the chat API client**

```ts
// lib/chatApi.ts
import { cmGet } from "./cmClient";

export interface Message {
  id: string;
  matchId: string;
  senderUserId: string;
  content: string;
  createdAt: string;
}

export interface MessagePage {
  messages: Message[];
  nextCursor?: string | null;
  hasMore?: boolean;
}

export interface PitchCardData {
  displayHandle: string;
  pitch: string;
  funFact: string | null;
}

export interface RevealStatus {
  selfReady: boolean;
  otherReady: boolean;
  revealed: boolean;
}

export interface RevealedPhoto {
  position: number;
  photoUrl: string;
}

export function getMatchMessages(
  matchId: string,
  opts: { cursor?: string; since?: string; limit?: number } = {},
): Promise<MessagePage> {
  const params = new URLSearchParams();
  if (opts.since) params.set("since", opts.since);
  else if (opts.cursor) params.set("cursor", opts.cursor);
  if (opts.limit) params.set("limit", String(opts.limit));
  const qs = params.toString();
  return cmGet<MessagePage>(`matches/${matchId}/messages${qs ? `?${qs}` : ""}`);
}

export function getPitch(matchId: string): Promise<PitchCardData | null> {
  return cmGet<PitchCardData | null>(`matches/${matchId}/pitch`);
}

export function getRevealStatus(matchId: string): Promise<RevealStatus> {
  return cmGet<RevealStatus>(`matches/${matchId}/reveal-status`);
}

export function getRevealedPhotos(
  matchId: string,
): Promise<{ photos: RevealedPhoto[]; expiresIn: number }> {
  return cmGet(`matches/${matchId}/photos`);
}
```

- [ ] **Step 4: Verify**

Run: `npm run typecheck` — expect pass.

- [ ] **Step 5: Commit**

```bash
git add lib/cmClient.ts lib/matchesApi.ts lib/chatApi.ts
git commit -m "feat: add client-side matches/chat API wrappers"
```

---

### Task 7: Routing fix — `/welcome` interstitial vs. `/matches` destination

**Files:**
- Modify: `lib/onboarding.ts:33-37`
- Modify: `app/welcome/page.tsx`

**Interfaces:**
- Produces: `resolveOnboardingRoute({onboardingStatus: "completed", ...})` now returns `"/matches"`. `/welcome` gains a "Continue" link to `/matches`.

- [ ] **Step 1: Change the completed-status destination**

In `lib/onboarding.ts`, replace:

```ts
// Single mapping from status to destination route, used by both the
// server-side entry redirect (app/onboarding/page.tsx) and anything else
// that already has a fetched status. 'completed' goes to /welcome, not a
// /matches tab — cm-web has no post-onboarding app surface yet, /welcome is
// the current stand-in landing page for a fully-onboarded account.
export function resolveOnboardingRoute(status: OnboardingStatus): string {
  if (status.onboardingStatus === "completed") return "/welcome";
```

with:

```ts
// Single mapping from status to destination route, used by both the
// server-side entry redirect (app/onboarding/page.tsx) and anything else
// that already has a fetched status. 'completed' goes straight to
// /matches — /welcome is a one-time interstitial reached only right after
// finishing onboarding (see app/onboarding/photos/page.tsx's own
// router.push("/welcome")), never through this status-resolution path, so
// a returning user never sees it again on login/session-resume.
export function resolveOnboardingRoute(status: OnboardingStatus): string {
  if (status.onboardingStatus === "completed") return "/matches";
```

- [ ] **Step 2: Add the Continue link to `/welcome`**

In `app/welcome/page.tsx`, add the import and the link:

```tsx
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Welcome — laazo.",
};

export default function WelcomePage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 text-center">
      <div>
        <h1
          className="text-[clamp(32px,5vw,44px)] text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You&rsquo;re in.
        </h1>
        <p
          className="mt-3 text-[15px] text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          The rest of laazo is coming soon.
        </p>
        <Link
          href="/matches"
          className="mt-8 inline-block rounded-full bg-(--sand-500) px-8 py-3 text-sm font-semibold text-(--fern-800)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Continue
        </Link>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck` — expect pass (note: this will fail until Task 9 creates `/matches` — that's expected and fine to leave as a forward reference; re-run typecheck after Task 9 to confirm the link target resolves. `next/link`'s `href` isn't type-checked against actual routes by `tsc`, so this specific step won't error either way, but functionally the page won't exist until Task 9).

Manual check (do this after Task 9 is done, not now): complete onboarding as a fresh test account, confirm you land on `/welcome`, click Continue, confirm you land on `/matches`. Then log out and log back in with an account that already completed onboarding — confirm you land directly on `/matches`, never `/welcome`.

- [ ] **Step 4: Commit**

```bash
git add lib/onboarding.ts app/welcome/page.tsx
git commit -m "fix: /welcome is a one-time interstitial, not the recurring post-onboarding destination"
```

---

### Task 8: `useMatches` hook and read-state helper

**Files:**
- Create: `lib/readState.ts`
- Create: `hooks/useMatches.ts`

**Interfaces:**
- Consumes: `getChatSocket()` (Task 3), `getMatches`/`getMe` (Task 6), `MatchListItem`/`MatchPreview`/`AdmissionStatus`/`Me` types (Task 6).
- Produces: `useMatches(currentUserId: string, initial: {matches: MatchListItem[]; waitlisted: boolean; admissionStatus: AdmissionStatus})` returning `{matches, loading, error, waitlisted, admissionStatus, previews, typing, unread, markSeen, reload, refresh}`.

- [ ] **Step 1: Write the localStorage read-cursor helper**

```ts
// lib/readState.ts
// Per-user, per-match "last seen" timestamps, used only to derive the
// matches list's unread dot. Namespaced by userId so two accounts signing
// in on the same browser don't bleed unread state into each other.
function storageKey(userId: string): string {
  return `cm:lastRead:${userId}`;
}

export function getReadState(userId: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(storageKey(userId));
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function markRead(userId: string, matchId: string, at: string): void {
  if (typeof window === "undefined") return;
  const state = getReadState(userId);
  state[matchId] = at;
  window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
}

export function clearMatchRead(userId: string, matchId: string): void {
  if (typeof window === "undefined") return;
  const state = getReadState(userId);
  if (!(matchId in state)) return;
  delete state[matchId];
  window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
}
```

- [ ] **Step 2: Write the hook**

```ts
// hooks/useMatches.ts
"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getChatSocket } from "@/lib/socket";
import { getMatches, getMe } from "@/lib/matchesApi";
import { getMatchMessages } from "@/lib/chatApi";
import { getReadState, markRead, clearMatchRead } from "@/lib/readState";
import type {
  AdmissionStatus,
  MatchListItem,
  MatchPreview,
} from "@/lib/matchesApi";

const TYPING_OTHER_TIMEOUT_MS = 7000;

interface MessageNewPayload {
  id: string;
  matchId: string;
  senderUserId: string;
  content: string;
  createdAt: string;
}

interface MatchEndedPayload {
  matchId: string;
}

// Web port of cm-app's hooks/useMatches.ts, trimmed of RN-only concerns
// (AsyncStorage cold-start cache — SSR already solves that here; MMKV
// reveal-status cache — not needed since this list doesn't show reveal
// state). See the design doc's Matches list pane section.
export function useMatches(
  currentUserId: string,
  initial: {
    matches: MatchListItem[];
    waitlisted: boolean;
    admissionStatus: AdmissionStatus;
  },
) {
  const [matches, setMatches] = useState<MatchListItem[]>(initial.matches);
  const [waitlisted, setWaitlisted] = useState(initial.waitlisted);
  const [admissionStatus, setAdmissionStatus] = useState<AdmissionStatus>(
    initial.admissionStatus,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, MatchPreview>>({});
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const [lastReadAt, setLastReadAt] = useState<Record<string, string>>(() =>
    getReadState(currentUserId),
  );

  const matchIdsRef = useRef<string[]>(initial.matches.map((m) => m.id));
  const typingTimersRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const missedLiveUpdatesRef = useRef(false);
  const loadInFlightRef = useRef(false);

  const joinRooms = useCallback(() => {
    const socket = getChatSocket();
    if (!socket.connected) return;
    for (const id of matchIdsRef.current) {
      socket.emit("room:join", { matchId: id });
    }
  }, []);

  const load = useCallback(async () => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const [matchesPage, me] = await Promise.all([getMatches(), getMe()]);
      setMatches(matchesPage.matches);
      setWaitlisted(me.waitlisted);
      setAdmissionStatus(me.admissionStatus);
      matchIdsRef.current = matchesPage.matches.map((m) => m.id);
      joinRooms();
      setLastReadAt(getReadState(currentUserId));

      const results = await Promise.all(
        matchesPage.matches.map(async (m) => {
          const page = await getMatchMessages(m.id, { limit: 1 }).catch(
            () => null,
          );
          return { id: m.id, latest: page?.messages[0] ?? null };
        }),
      );
      setPreviews((prev) => {
        const next = { ...prev };
        for (const r of results) {
          if (!r.latest) continue;
          next[r.id] = {
            content: r.latest.content,
            senderUserId: r.latest.senderUserId,
            createdAt: r.latest.createdAt,
          };
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load matches.");
    } finally {
      setLoading(false);
      loadInFlightRef.current = false;
    }
  }, [joinRooms, currentUserId]);

  useEffect(() => {
    const socket = getChatSocket();

    const handleConnect = () => {
      joinRooms();
      if (missedLiveUpdatesRef.current) {
        missedLiveUpdatesRef.current = false;
        load();
      }
    };
    const handleDisconnect = () => {
      missedLiveUpdatesRef.current = true;
    };
    const handleMatchFound = () => load();
    const handleMessageNew = (payload: MessageNewPayload) => {
      if (!matchIdsRef.current.includes(payload.matchId)) return;
      setPreviews((prev) => ({
        ...prev,
        [payload.matchId]: {
          content: payload.content,
          senderUserId: payload.senderUserId,
          createdAt: payload.createdAt,
        },
      }));
      if (payload.senderUserId !== currentUserId) {
        const timer = typingTimersRef.current.get(payload.matchId);
        if (timer) {
          clearTimeout(timer);
          typingTimersRef.current.delete(payload.matchId);
        }
        setTyping((prev) =>
          prev[payload.matchId] ? { ...prev, [payload.matchId]: false } : prev,
        );
      }
    };
    const handleTypingStart = (payload: { matchId: string }) => {
      setTyping((prev) => ({ ...prev, [payload.matchId]: true }));
      const existing = typingTimersRef.current.get(payload.matchId);
      if (existing) clearTimeout(existing);
      typingTimersRef.current.set(
        payload.matchId,
        setTimeout(() => {
          typingTimersRef.current.delete(payload.matchId);
          setTyping((prev) => ({ ...prev, [payload.matchId]: false }));
        }, TYPING_OTHER_TIMEOUT_MS),
      );
    };
    const handleTypingStop = (payload: { matchId: string }) => {
      const existing = typingTimersRef.current.get(payload.matchId);
      if (existing) {
        clearTimeout(existing);
        typingTimersRef.current.delete(payload.matchId);
      }
      setTyping((prev) => ({ ...prev, [payload.matchId]: false }));
    };
    const handleMatchEnded = (payload: MatchEndedPayload) => {
      setMatches((prev) => prev.filter((m) => m.id !== payload.matchId));
      matchIdsRef.current = matchIdsRef.current.filter(
        (id) => id !== payload.matchId,
      );
      setPreviews((prev) => {
        if (!(payload.matchId in prev)) return prev;
        const { [payload.matchId]: _removed, ...rest } = prev;
        return rest;
      });
      clearMatchRead(currentUserId, payload.matchId);
      setLastReadAt((prev) => {
        if (!(payload.matchId in prev)) return prev;
        const { [payload.matchId]: _removed, ...rest } = prev;
        return rest;
      });
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("match:found", handleMatchFound);
    socket.on("message:new", handleMessageNew);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);
    socket.on("match:ended", handleMatchEnded);

    if (socket.connected) joinRooms();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("match:found", handleMatchFound);
      socket.off("message:new", handleMessageNew);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      socket.off("match:ended", handleMatchEnded);
      for (const timer of typingTimersRef.current.values()) clearTimeout(timer);
      typingTimersRef.current.clear();
    };
  }, [joinRooms, load, currentUserId]);

  const refresh = useCallback(() => {
    const socket = getChatSocket();
    const needsReload = !socket.connected || missedLiveUpdatesRef.current;
    if (!needsReload) return;
    missedLiveUpdatesRef.current = false;
    load();
  }, [load]);

  const markSeen = useCallback(
    (matchId: string) => {
      const at = previews[matchId]?.createdAt ?? new Date().toISOString();
      markRead(currentUserId, matchId, at);
      setLastReadAt((prev) => ({ ...prev, [matchId]: at }));
    },
    [currentUserId, previews],
  );

  const unread = useMemo(() => {
    const result: Record<string, boolean> = {};
    for (const match of matches) {
      const preview = previews[match.id];
      if (!preview || preview.senderUserId === currentUserId) continue;
      const readAt = lastReadAt[match.id];
      result[match.id] =
        !readAt ||
        new Date(preview.createdAt).getTime() > new Date(readAt).getTime();
    }
    return result;
  }, [matches, previews, lastReadAt, currentUserId]);

  return {
    matches,
    loading,
    error,
    waitlisted,
    admissionStatus,
    previews,
    typing,
    unread,
    markSeen,
    reload: load,
    refresh,
  };
}
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck` — expect pass.

- [ ] **Step 4: Commit**

```bash
git add lib/readState.ts hooks/useMatches.ts
git commit -m "feat: add useMatches hook (matches list state + socket wiring)"
```

---

### Task 9: Matches list UI components + `/matches` route

**Files:**
- Create: `components/matches/CurrentUserContext.tsx`
- Create: `components/matches/PausedBanner.tsx`
- Create: `components/matches/EmptyState.tsx`
- Create: `components/matches/MatchRow.tsx`
- Create: `components/matches/MatchesListPane.tsx`
- Create: `app/matches/layout.tsx`
- Create: `app/matches/page.tsx`

**Interfaces:**
- Consumes: `useMatches` (Task 8), `Me`/`MatchListItem`/`MatchPreview` types (Task 6), `getValidAccessToken`/`cmServerAuthedRequest` (existing).
- Produces: `CurrentUserProvider`/`useCurrentUser()`; visiting `/matches` while authenticated renders the matches list inside the shell (shell itself completed in Task 10 — this task renders `MatchesShell` as a temporary pass-through so the route is testable now, then Task 10 fills it in).

- [ ] **Step 1: Write the current-user context**

```tsx
// components/matches/CurrentUserContext.tsx
"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Me } from "@/lib/matchesApi";

const CurrentUserContext = createContext<Me | null>(null);

export function CurrentUserProvider({
  me,
  children,
}: {
  me: Me;
  children: ReactNode;
}) {
  return (
    <CurrentUserContext.Provider value={me}>
      {children}
    </CurrentUserContext.Provider>
  );
}

export function useCurrentUser(): Me {
  const me = useContext(CurrentUserContext);
  if (!me) {
    throw new Error("useCurrentUser must be used within CurrentUserProvider");
  }
  return me;
}
```

- [ ] **Step 2: Write the paused banner (verbatim copy)**

```tsx
// components/matches/PausedBanner.tsx
export function PausedBanner() {
  return (
    <div
      className="border-b border-(--border-subtle)"
      style={{ backgroundColor: "rgba(229,104,122,0.10)" }}
    >
      <p
        className="px-4 py-3 text-[13px] leading-[19px] text-(--danger)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        Your profile has been paused. Check the profile section for more
        details.
      </p>
    </div>
  );
}
```

- [ ] **Step 3: Write the empty state (verbatim copy, priority order paused > pendingClearance > waitlisted > default)**

```tsx
// components/matches/EmptyState.tsx
export function EmptyState({
  paused,
  pendingClearance,
  waitlisted,
}: {
  paused: boolean;
  pendingClearance: boolean;
  waitlisted: boolean;
}) {
  const heading = paused
    ? "Matching is on hold."
    : pendingClearance
      ? "You’re on the waiting list."
      : waitlisted
        ? "You’re in line."
        : "Nothing yet - good.";

  const body = paused
    ? "Reactivate your profile from the profile section to start matching again."
    : pendingClearance
      ? "Invite more of your friends from your university to make the process faster."
      : waitlisted
        ? "Matches are handed out fairly, a few at a time. Yours is on its way - we’ll nudge you the moment it lands."
        : "We match slowly and on purpose. When someone appears here, they were picked for you - not for everyone.";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
      <p
        className="text-base text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {heading}
      </p>
      <p
        className="max-w-xs text-sm text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {body}
      </p>
    </div>
  );
}
```

- [ ] **Step 4: Write the match row**

```tsx
// components/matches/MatchRow.tsx
"use client";

import Link from "next/link";
import type { MatchListItem, MatchPreview } from "@/lib/matchesApi";

export function MatchRow({
  match,
  preview,
  isTyping,
  isUnread,
  onOpen,
}: {
  match: MatchListItem;
  preview?: MatchPreview;
  isTyping: boolean;
  isUnread: boolean;
  onOpen: () => void;
}) {
  const handle = match.otherParticipant?.displayHandle ?? "…";
  const snippet = isTyping
    ? "typing…"
    : (preview?.content ?? match.otherParticipant?.pitch ?? "");

  return (
    <Link
      href={`/matches/${match.id}`}
      onClick={onOpen}
      className="flex items-center gap-3 border-b border-(--border-subtle) px-4 py-3 hover:bg-(--fern-700)"
    >
      <div
        className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-(--fern-600) text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {handle.charAt(0).toUpperCase()}
      </div>
      <div className="min-w-0 flex-1">
        <p
          className="truncate text-sm text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {handle}
        </p>
        <p
          className="truncate text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {snippet}
        </p>
      </div>
      {isUnread && (
        <span className="h-2 w-2 flex-none rounded-full bg-(--sand-500)" />
      )}
    </Link>
  );
}
```

- [ ] **Step 5: Write the list pane**

```tsx
// components/matches/MatchesListPane.tsx
"use client";

import { useMatches } from "@/hooks/useMatches";
import { useCurrentUser } from "./CurrentUserContext";
import { MatchRow } from "./MatchRow";
import { PausedBanner } from "./PausedBanner";
import { EmptyState } from "./EmptyState";
import type { AdmissionStatus, MatchListItem } from "@/lib/matchesApi";

export function MatchesListPane({
  initialMatches,
  initialWaitlisted,
  initialAdmissionStatus,
}: {
  initialMatches: MatchListItem[];
  initialWaitlisted: boolean;
  initialAdmissionStatus: AdmissionStatus;
}) {
  const me = useCurrentUser();
  const {
    matches,
    loading,
    error,
    previews,
    typing,
    unread,
    markSeen,
    reload,
    admissionStatus,
    waitlisted,
  } = useMatches(me.id, {
    matches: initialMatches,
    waitlisted: initialWaitlisted,
    admissionStatus: initialAdmissionStatus,
  });

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto">
      {admissionStatus === "on_pause" && <PausedBanner />}
      {loading && matches.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <p
            className="text-sm text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Loading…
          </p>
        </div>
      ) : error ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <p
            className="text-sm text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {error}
          </p>
          <button
            type="button"
            onClick={reload}
            className="text-sm text-(--sand-400)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Try again
          </button>
        </div>
      ) : matches.length === 0 ? (
        <EmptyState
          paused={admissionStatus === "on_pause"}
          pendingClearance={admissionStatus === "pending_clearance"}
          waitlisted={waitlisted}
        />
      ) : (
        <div className="flex flex-col">
          {matches.map((match) => (
            <MatchRow
              key={match.id}
              match={match}
              preview={previews[match.id]}
              isTyping={Boolean(typing[match.id])}
              isUnread={Boolean(unread[match.id])}
              onOpen={() => markSeen(match.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 6: Write the layout (SSR auth guard + initial fetch) — temporary pass-through render**

```tsx
// app/matches/layout.tsx
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { CurrentUserProvider } from "@/components/matches/CurrentUserContext";
import { MatchesListPane } from "@/components/matches/MatchesListPane";
import type { Me, MatchListItem } from "@/lib/matchesApi";

// NOTE: this layout's render is replaced in Task 10 by <MatchesShell>,
// which adds the left rail, profile avatar, and responsive pane toggle.
// This intermediate version exists so /matches is fetch-correct and
// testable before that shell is built.
export default async function MatchesLayout({
  children,
}: {
  children: ReactNode;
}) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  const [me, matchesPage] = await Promise.all([
    cmServerAuthedRequest<Me>("/users/me", { method: "GET", accessToken }),
    cmServerAuthedRequest<{ matches: MatchListItem[]; nextCursor: string | null }>(
      "/matches?status=active",
      { method: "GET", accessToken },
    ),
  ]);

  return (
    <CurrentUserProvider me={me}>
      <div className="flex h-dvh w-full bg-(--fern-800)">
        <div className="flex h-full w-full flex-col lg:w-[360px] lg:flex-none lg:border-r lg:border-(--border-subtle)">
          <MatchesListPane
            initialMatches={matchesPage.matches}
            initialWaitlisted={me.waitlisted}
            initialAdmissionStatus={me.admissionStatus}
          />
        </div>
        <div className="hidden h-full min-w-0 flex-1 lg:flex">{children}</div>
      </div>
    </CurrentUserProvider>
  );
}
```

- [ ] **Step 7: Write the index placeholder page**

```tsx
// app/matches/page.tsx
export default function MatchesIndexPage() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <p
        className="text-sm text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        Select a conversation to start chatting.
      </p>
    </div>
  );
}
```

- [ ] **Step 8: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev`, log in as a test account with at least one active match, visit `http://localhost:3030/matches`.
Expected: the matches list renders with each match's handle and pitch/preview snippet. Resize the window below 1024px width — confirm the list still renders full-width (the `lg:` prefixes only affect the desktop split, which isn't wired yet — that's expected, Task 10 finishes this).

Also test with a test account that has zero matches in each of the four `admissionStatus`/`waitlisted` states if you have fixtures for them (paused, pending_clearance, waitlisted, default) — confirm the exact copy from Global Constraints appears for each.

- [ ] **Step 9: Commit**

```bash
git add components/matches/CurrentUserContext.tsx components/matches/PausedBanner.tsx components/matches/EmptyState.tsx components/matches/MatchRow.tsx components/matches/MatchesListPane.tsx app/matches/layout.tsx app/matches/page.tsx
git commit -m "feat: matches list UI and /matches route"
```

---

### Task 10: `MatchesShell` — left rail, profile avatar, responsive pane toggle

**Files:**
- Create: `components/matches/ProfileAvatarButton.tsx`
- Create: `components/matches/LeftRail.tsx`
- Create: `components/matches/BackToMatchesLink.tsx`
- Create: `components/matches/MatchesShell.tsx`
- Modify: `app/matches/layout.tsx` (replace the temporary render from Task 9 with `<MatchesShell>`)
- Create: `app/matches/profile/page.tsx`
- Create: `app/matches/review/page.tsx`

**Interfaces:**
- Consumes: `useCurrentUser` (Task 9), `useAuth` (existing `hooks/useAuth.tsx`).
- Produces: `MatchesShell({me, initialMatches, children})` — the real shell described in the spec's Left Rail and Responsive Behavior sections. `BackToMatchesLink` reused by the chat header (Task 13) and the two stub pages.

- [ ] **Step 1: Write the profile avatar button**

```tsx
// components/matches/ProfileAvatarButton.tsx
"use client";

import { useCurrentUser } from "./CurrentUserContext";

export function ProfileAvatarButton({ onClick }: { onClick: () => void }) {
  const me = useCurrentUser();
  const initial = me.displayHandle.charAt(0).toUpperCase();

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open profile menu"
      className="absolute left-4 top-4 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-(--sand-500) font-semibold text-(--fern-800)"
      style={{ fontFamily: "var(--font-lz-heading)" }}
    >
      {initial}
    </button>
  );
}
```

- [ ] **Step 2: Write the left rail**

```tsx
// components/matches/LeftRail.tsx
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentUser } from "./CurrentUserContext";

export function LeftRail({ onClose }: { onClose: () => void }) {
  const me = useCurrentUser();
  const { logout } = useAuth();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="fixed left-0 top-0 z-50 flex h-full w-72 flex-col gap-1 bg-(--fern-700) p-5 shadow-xl">
        <p
          className="mb-4 truncate text-sm text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          {me.displayHandle}
        </p>
        <Link
          href="/matches/profile"
          onClick={onClose}
          className="rounded-md px-3 py-2 text-left text-(--paper-dim) hover:bg-(--fern-600)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Profile
        </Link>
        <Link
          href="/matches/review"
          onClick={onClose}
          className="rounded-md px-3 py-2 text-left text-(--paper-dim) hover:bg-(--fern-600)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Review
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-auto rounded-md px-3 py-2 text-left text-(--danger) hover:bg-(--fern-600)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Logout
        </button>
      </div>
    </>
  );
}
```

- [ ] **Step 3: Write the shared mobile back link**

```tsx
// components/matches/BackToMatchesLink.tsx
import Link from "next/link";

export function BackToMatchesLink() {
  return (
    <Link
      href="/matches"
      className="inline-flex flex-none items-center gap-1 px-3 py-3 text-sm text-(--sand-300) lg:hidden"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      &lsaquo; Matches
    </Link>
  );
}
```

- [ ] **Step 4: Write the shell**

```tsx
// components/matches/MatchesShell.tsx
"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CurrentUserProvider } from "./CurrentUserContext";
import { ProfileAvatarButton } from "./ProfileAvatarButton";
import { LeftRail } from "./LeftRail";
import { MatchesListPane } from "./MatchesListPane";
import type { AdmissionStatus, Me, MatchListItem } from "@/lib/matchesApi";

// Owns everything interactive under /matches: the profile avatar and its
// left-rail overlay/drawer, and the desktop-two-pane /
// mobile-single-pane toggle. See the design doc's Responsive Behavior
// section for why both panes stay mounted at all times (so useMatches'
// socket listeners keep running even while a thread/profile/review page
// is showing full-screen on mobile) and only visibility is toggled via
// CSS.
export function MatchesShell({
  me,
  initialMatches,
  children,
}: {
  me: Me;
  initialMatches: MatchListItem[];
  children: ReactNode;
}) {
  const [railOpen, setRailOpen] = useState(false);
  const pathname = usePathname();
  const showingList = pathname === "/matches";

  return (
    <CurrentUserProvider me={me}>
      <div className="relative flex h-dvh w-full overflow-hidden bg-(--fern-800)">
        <ProfileAvatarButton onClick={() => setRailOpen(true)} />
        {railOpen && <LeftRail onClose={() => setRailOpen(false)} />}
        <div
          className={`h-full w-full flex-col pt-16 lg:flex lg:w-[360px] lg:flex-none lg:border-r lg:border-(--border-subtle) lg:pt-0 ${
            showingList ? "flex" : "hidden"
          }`}
        >
          <MatchesListPane
            initialMatches={initialMatches}
            initialWaitlisted={me.waitlisted}
            initialAdmissionStatus={me.admissionStatus}
          />
        </div>
        <div
          className={`h-full min-w-0 flex-1 lg:flex ${
            showingList ? "hidden" : "flex"
          }`}
        >
          {children}
        </div>
      </div>
    </CurrentUserProvider>
  );
}
```

- [ ] **Step 5: Replace the layout's temporary render**

Replace the full contents of `app/matches/layout.tsx` with:

```tsx
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { MatchesShell } from "@/components/matches/MatchesShell";
import type { Me, MatchListItem } from "@/lib/matchesApi";

export default async function MatchesLayout({
  children,
}: {
  children: ReactNode;
}) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  const [me, matchesPage] = await Promise.all([
    cmServerAuthedRequest<Me>("/users/me", { method: "GET", accessToken }),
    cmServerAuthedRequest<{ matches: MatchListItem[]; nextCursor: string | null }>(
      "/matches?status=active",
      { method: "GET", accessToken },
    ),
  ]);

  return (
    <MatchesShell me={me} initialMatches={matchesPage.matches}>
      {children}
    </MatchesShell>
  );
}
```

- [ ] **Step 6: Write the Profile and Review stub pages**

```tsx
// app/matches/profile/page.tsx
import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";

export default function ProfilePage() {
  return (
    <div className="flex h-full w-full flex-col">
      <BackToMatchesLink />
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <p
          className="text-sm text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Your profile is coming soon.
        </p>
      </div>
    </div>
  );
}
```

```tsx
// app/matches/review/page.tsx
import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";

export default function ReviewPage() {
  return (
    <div className="flex h-full w-full flex-col">
      <BackToMatchesLink />
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <p
          className="text-sm text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Feedback is coming soon.
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 7: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev`, visit `/matches` at a desktop width (≥ 1024px): confirm the list pane and the "Select a conversation" placeholder show side by side, and the profile avatar sits top-left. Click it — confirm the rail opens as an overlay with Profile/Review/Logout, and clicking outside it (the backdrop) closes it. Click Profile — confirm you land on `/matches/profile` and the list stays visible alongside it (desktop). Click Logout — confirm you're redirected to `/login` and a subsequent visit to `/matches` redirects to `/login` too (session cleared).

Resize below 1024px (or use a phone-width browser emulation): visit `/matches` — confirm only the list shows, no split. Navigate to `/matches/profile` via the rail — confirm only the profile stub shows now (list hidden), with a "‹ Matches" link visible that returns to the list.

- [ ] **Step 8: Commit**

```bash
git add components/matches/ProfileAvatarButton.tsx components/matches/LeftRail.tsx components/matches/BackToMatchesLink.tsx components/matches/MatchesShell.tsx app/matches/layout.tsx app/matches/profile/page.tsx app/matches/review/page.tsx
git commit -m "feat: left rail, profile avatar, responsive pane toggle, profile/review stubs"
```

---

### Task 11: Reply encoding port (`lib/chatReply.ts`)

**Files:**
- Create: `lib/chatReply.ts`

**Interfaces:**
- Produces: `parseMessageContent(raw: string): {quote: {senderUserId: string; text: string} | null; text: string}`, `buildReplyContent(quotedSenderUserId: string, quotedRawContent: string, ownText: string): string`, `truncateForQuote(text: string): string`.

- [ ] **Step 1: Port the module near-verbatim from cm-app**

This is a pure, platform-independent client-side encoding — copy cm-app's `lib/chatReply.ts` unchanged (no RN dependencies in this file, so no adaptation needed):

```ts
// lib/chatReply.ts
// Reply is a client-only convention layered on top of the existing plain
// text `content` field -- cm-server has no reply/thread concept and isn't
// changed for this (see cm-server's chat domain: message content is just
// a string). A reply is sent as one ordinary message whose content
// carries a small machine-readable quote header ahead of the user's own
// text, so the receiving side can render the same quoted-preview UI
// without any new socket/API field. Anything that doesn't start with the
// marker (every message sent before this feature existed, or a message
// from a build that doesn't have it) parses as plain text -- this must
// never throw or produce visible garbage for those. Ported unchanged from
// cm-app's lib/chatReply.ts.

const ZWSP = String.fromCharCode(0x200b);
const REPLY_MARKER = ZWSP + ZWSP + "QR" + ZWSP;
const REPLY_END = ZWSP + ZWSP;
const MAX_QUOTE_LINES = 3;
const MAX_QUOTE_CHARS = 160;

export interface QuotedPreview {
  senderUserId: string;
  text: string;
}

export interface ParsedMessageContent {
  quote: QuotedPreview | null;
  text: string;
}

function sanitizeForEmbedding(text: string): string {
  return text.split(ZWSP).join("");
}

export function truncateForQuote(text: string): string {
  const lines = text.split("\n");
  const clippedByLines = lines.length > MAX_QUOTE_LINES;
  let truncated = lines.slice(0, MAX_QUOTE_LINES).join("\n");
  const clippedByChars = truncated.length > MAX_QUOTE_CHARS;
  if (clippedByChars) {
    truncated = truncated.slice(0, MAX_QUOTE_CHARS);
  }
  return clippedByLines || clippedByChars
    ? `${truncated.trimEnd()}…`
    : truncated;
}

export function parseMessageContent(raw: string): ParsedMessageContent {
  if (!raw.startsWith(REPLY_MARKER)) return { quote: null, text: raw };

  const endIdx = raw.indexOf(REPLY_END, REPLY_MARKER.length);
  if (endIdx === -1) return { quote: null, text: raw };

  const jsonPart = raw.slice(REPLY_MARKER.length, endIdx);
  try {
    const parsed = JSON.parse(jsonPart) as Partial<QuotedPreview>;
    if (
      typeof parsed.senderUserId !== "string" ||
      typeof parsed.text !== "string"
    ) {
      return { quote: null, text: raw };
    }
    return {
      quote: { senderUserId: parsed.senderUserId, text: parsed.text },
      text: raw.slice(endIdx + REPLY_END.length),
    };
  } catch {
    return { quote: null, text: raw };
  }
}

export function buildReplyContent(
  quotedSenderUserId: string,
  quotedRawContent: string,
  ownText: string,
): string {
  const { text: quotedPlainText } = parseMessageContent(quotedRawContent);
  const quote: QuotedPreview = {
    senderUserId: quotedSenderUserId,
    text: sanitizeForEmbedding(truncateForQuote(quotedPlainText)),
  };
  return `${REPLY_MARKER}${JSON.stringify(quote)}${REPLY_END}${ownText}`;
}
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck` — expect pass.

- [ ] **Step 3: Commit**

```bash
git add lib/chatReply.ts
git commit -m "feat: port reply encoding (lib/chatReply.ts) from cm-app"
```

---

### Task 12: `useChat` hook

**Files:**
- Create: `hooks/useChat.ts`

**Interfaces:**
- Consumes: `getChatSocket()` (Task 3), `getMatchMessages` (Task 6), `buildReplyContent` (Task 11), `Message`/`PitchCardData` types (Task 6).
- Produces: `ChatMessage` (exported type, `Message & {status: "sending"|"sent"|"error"; clientMessageId?: string}`), `useChat(matchId, currentUserId, initial)` returning `{messages, pitchCard, otherTyping, nextCursor, loadingOlder, loadOlder, sendMessage, retryMessage, replyTo, setReplyTo, notifyTyping}`.

- [ ] **Step 1: Write the hook**

```ts
// hooks/useChat.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getChatSocket } from "@/lib/socket";
import { getMatchMessages } from "@/lib/chatApi";
import { buildReplyContent } from "@/lib/chatReply";
import type { Message, PitchCardData } from "@/lib/chatApi";

export interface ChatMessage extends Message {
  status: "sending" | "sent" | "error";
  clientMessageId?: string;
}

const TYPING_DEBOUNCE_MS = 2500;

function generateClientMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Web port of cm-app's hooks/useChat.ts, trimmed of RN-only concerns
// (MMKV chat cache — not needed since SSR already seeds the initial page
// and this hook doesn't need to survive an app-level cold start the way
// the mobile client does).
export function useChat(
  matchId: string,
  currentUserId: string,
  initial: {
    messages: Message[]; // newest-first, as returned by GET .../messages
    nextCursor: string | null;
    pitchCard: PitchCardData | null;
  },
) {
  // Server returns newest-first; the thread displays oldest-first.
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    [...initial.messages].reverse().map((m) => ({ ...m, status: "sent" as const })),
  );
  const [nextCursor, setNextCursor] = useState(initial.nextCursor);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [pitchCard] = useState(initial.pitchCard);
  const [otherTyping, setOtherTyping] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const newestWatermarkRef = useRef<{ id: string; createdAt: string } | null>(
    initial.messages[0]
      ? { id: initial.messages[0].id, createdAt: initial.messages[0].createdAt }
      : null,
  );

  const resync = useCallback(async () => {
    if (!newestWatermarkRef.current) return;
    try {
      const page = await getMatchMessages(matchId, {
        since: `${newestWatermarkRef.current.id}|${newestWatermarkRef.current.createdAt}`,
      });
      if (page.messages.length === 0) return;
      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const fresh = page.messages
          .filter((m) => !known.has(m.id))
          .map((m) => ({ ...m, status: "sent" as const }));
        if (fresh.length === 0) return prev;
        const last = fresh[fresh.length - 1];
        newestWatermarkRef.current = { id: last.id, createdAt: last.createdAt };
        return [...prev, ...fresh];
      });
    } catch {
      // best-effort catch-up; the next reconnect or a manual reload retries
    }
  }, [matchId]);

  useEffect(() => {
    const socket = getChatSocket();
    if (socket.connected) socket.emit("room:join", { matchId });

    const handleConnect = () => {
      socket.emit("room:join", { matchId });
      resync();
    };

    const handleMessageNew = (payload: Message) => {
      if (payload.matchId !== matchId) return;
      if (
        !newestWatermarkRef.current ||
        payload.createdAt > newestWatermarkRef.current.createdAt
      ) {
        newestWatermarkRef.current = { id: payload.id, createdAt: payload.createdAt };
      }
      setMessages((prev) => {
        if (payload.senderUserId === currentUserId) {
          const pendingIdx = prev.findIndex(
            (m) =>
              m.status === "sending" &&
              m.senderUserId === currentUserId &&
              m.content === payload.content,
          );
          if (pendingIdx !== -1) {
            const next = [...prev];
            next[pendingIdx] = { ...payload, status: "sent" };
            return next;
          }
        }
        if (prev.some((m) => m.id === payload.id)) return prev;
        return [...prev, { ...payload, status: "sent" }];
      });
      if (payload.senderUserId !== currentUserId) setOtherTyping(false);
    };

    const handleMessageSent = (payload: {
      clientMessageId: string;
      messageId: string;
    }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.clientMessageId === payload.clientMessageId
            ? { ...m, id: payload.messageId, status: "sent" as const }
            : m,
        ),
      );
    };

    const handleMessageError = (payload: { clientMessageId?: string }) => {
      setMessages((prev) => {
        if (payload.clientMessageId) {
          return prev.map((m) =>
            m.clientMessageId === payload.clientMessageId
              ? { ...m, status: "error" as const }
              : m,
          );
        }
        const idxFromEnd = [...prev].reverse().findIndex((m) => m.status === "sending");
        if (idxFromEnd === -1) return prev;
        const realIdx = prev.length - 1 - idxFromEnd;
        const next = [...prev];
        next[realIdx] = { ...next[realIdx], status: "error" };
        return next;
      });
    };

    const handleTypingStart = (payload: { matchId: string }) => {
      if (payload.matchId === matchId) setOtherTyping(true);
    };
    const handleTypingStop = (payload: { matchId: string }) => {
      if (payload.matchId === matchId) setOtherTyping(false);
    };

    socket.on("connect", handleConnect);
    socket.on("message:new", handleMessageNew);
    socket.on("message:sent", handleMessageSent);
    socket.on("message:error", handleMessageError);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("message:new", handleMessageNew);
      socket.off("message:sent", handleMessageSent);
      socket.off("message:error", handleMessageError);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (isTypingRef.current) {
        socket.emit("typing:stop", { matchId });
        isTypingRef.current = false;
      }
    };
  }, [matchId, currentUserId, resync]);

  const loadOlder = useCallback(async () => {
    if (!nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await getMatchMessages(matchId, { cursor: nextCursor });
      setMessages((prev) => [
        ...[...page.messages].reverse().map((m) => ({ ...m, status: "sent" as const })),
        ...prev,
      ]);
      setNextCursor(page.nextCursor ?? null);
    } finally {
      setLoadingOlder(false);
    }
  }, [matchId, nextCursor, loadingOlder]);

  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const clientMessageId = generateClientMessageId();
      const content = replyTo
        ? buildReplyContent(replyTo.senderUserId, replyTo.content, trimmed)
        : trimmed;
      const optimistic: ChatMessage = {
        id: clientMessageId,
        matchId,
        senderUserId: currentUserId,
        content,
        createdAt: new Date().toISOString(),
        status: "sending",
        clientMessageId,
      };
      setMessages((prev) => [...prev, optimistic]);
      setReplyTo(null);
      const socket = getChatSocket();
      socket.emit("message", { matchId, clientMessageId, content });
      if (isTypingRef.current) {
        socket.emit("typing:stop", { matchId });
        isTypingRef.current = false;
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    },
    [matchId, currentUserId, replyTo],
  );

  const retryMessage = useCallback(
    (id: string) => {
      setMessages((prev) => {
        const msg = prev.find((m) => m.id === id);
        if (!msg) return prev;
        const clientMessageId = generateClientMessageId();
        getChatSocket().emit("message", { matchId, clientMessageId, content: msg.content });
        return prev.map((m) =>
          m.id === id
            ? { ...m, status: "sending" as const, clientMessageId, id: clientMessageId }
            : m,
        );
      });
    },
    [matchId],
  );

  const notifyTyping = useCallback(() => {
    const socket = getChatSocket();
    if (!isTypingRef.current) {
      socket.emit("typing:start", { matchId });
      isTypingRef.current = true;
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", { matchId });
      isTypingRef.current = false;
    }, TYPING_DEBOUNCE_MS);
  }, [matchId]);

  return {
    messages,
    pitchCard,
    otherTyping,
    nextCursor,
    loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    replyTo,
    setReplyTo,
    notifyTyping,
  };
}
```

- [ ] **Step 2: Verify**

Run: `npm run typecheck` — expect pass.

- [ ] **Step 3: Commit**

```bash
git add hooks/useChat.ts
git commit -m "feat: add useChat hook (message state, optimistic send, resync)"
```

---

### Task 13: Chat thread UI components + `/matches/[matchId]` route

**Files:**
- Create: `components/chat/PitchCard.tsx`
- Create: `components/chat/ReplyPreviewBar.tsx`
- Create: `components/chat/MessageBubble.tsx`
- Create: `components/chat/MessageList.tsx`
- Create: `components/chat/Composer.tsx`
- Create: `components/chat/ChatHeader.tsx`
- Create: `components/chat/ChatThread.tsx`
- Create: `app/matches/[matchId]/page.tsx`

**Interfaces:**
- Consumes: `useChat` (Task 12), `useCurrentUser` (Task 9), `BackToMatchesLink` (Task 10), `ChatMessage` type (Task 12), `parseMessageContent`/`truncateForQuote` (Task 11).
- Produces: `ChatThread({matchId, initialMessages, initialNextCursor, initialPitchCard, initialRevealStatus})` — `initialRevealStatus` is threaded through as a prop now and consumed starting Task 14 (reveal modal); this task renders an inert reveal button that does nothing yet.

- [ ] **Step 1: Write the Pitch card**

```tsx
// components/chat/PitchCard.tsx
import type { PitchCardData } from "@/lib/chatApi";

export function PitchCard({ pitch }: { pitch: PitchCardData }) {
  return (
    <div className="mx-4 mt-4 rounded-2xl bg-(--fern-700) p-4">
      <p
        className="text-xs uppercase tracking-wide text-(--sand-400)"
        style={{ fontFamily: "var(--font-lz-mono)" }}
      >
        {pitch.displayHandle}
      </p>
      <p
        className="mt-2 text-sm leading-relaxed text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {pitch.pitch}
      </p>
      {pitch.funFact && (
        <p
          className="mt-2 text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {pitch.funFact}
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Write the reply preview bar**

```tsx
// components/chat/ReplyPreviewBar.tsx
"use client";

import { parseMessageContent, truncateForQuote } from "@/lib/chatReply";

export function ReplyPreviewBar({
  senderLabel,
  content,
  onDismiss,
}: {
  senderLabel: string;
  content: string;
  onDismiss: () => void;
}) {
  const { text } = parseMessageContent(content);
  return (
    <div className="mx-4 mb-2 flex items-start gap-2 rounded-lg border-l-2 border-(--sand-500) bg-(--fern-700) px-3 py-2">
      <div className="min-w-0 flex-1">
        <p
          className="text-xs font-semibold text-(--sand-400)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Replying to {senderLabel}
        </p>
        <p
          className="truncate text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {truncateForQuote(text)}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Cancel reply"
        className="flex-none text-(--paper-dim)"
      >
        ×
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Write the message bubble**

```tsx
// components/chat/MessageBubble.tsx
"use client";

import type { ChatMessage } from "@/hooks/useChat";
import { parseMessageContent, truncateForQuote } from "@/lib/chatReply";

export function MessageBubble({
  message,
  isOwn,
  onReply,
  onRetry,
}: {
  message: ChatMessage;
  isOwn: boolean;
  onReply: () => void;
  onRetry: () => void;
}) {
  const { quote, text } = parseMessageContent(message.content);

  return (
    <div
      className={`group flex flex-col px-4 py-1 ${isOwn ? "items-end" : "items-start"}`}
    >
      <div className="flex items-center gap-2">
        {!isOwn && (
          <button
            type="button"
            onClick={onReply}
            className="hidden text-xs text-(--paper-dim) group-hover:inline"
          >
            Reply
          </button>
        )}
        <div
          className={
            isOwn
              ? "max-w-[80%] rounded-[16px_16px_4px_16px] bg-(--sand-500) px-[18px] py-[14px] text-[15px] leading-[1.5] text-(--fern-800)"
              : "max-w-[80%] rounded-[16px_16px_16px_4px] bg-(--fern-600) px-[18px] py-[14px] text-[15px] leading-[1.5] text-(--sand-300)"
          }
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {quote && (
            <p className="mb-1 border-l-2 border-current pl-2 text-xs opacity-70">
              {truncateForQuote(quote.text)}
            </p>
          )}
          {text}
        </div>
        {isOwn && (
          <button
            type="button"
            onClick={onReply}
            className="hidden text-xs text-(--paper-dim) group-hover:inline"
          >
            Reply
          </button>
        )}
      </div>
      {message.status === "error" && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 text-xs text-(--danger)"
        >
          Didn’t send · Tap to retry
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Write the message list (includes the Pitch card as its leading, scrollable item — matches cm-app's placement, not a sticky header)**

```tsx
// components/chat/MessageList.tsx
"use client";

import { useEffect, useRef } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import type { PitchCardData } from "@/lib/chatApi";
import { MessageBubble } from "./MessageBubble";
import { PitchCard } from "./PitchCard";

export function MessageList({
  messages,
  pitchCard,
  currentUserId,
  nextCursor,
  loadingOlder,
  onLoadOlder,
  onReply,
  onRetry,
}: {
  messages: ChatMessage[];
  pitchCard: PitchCardData | null;
  currentUserId: string;
  nextCursor: string | null;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  onReply: (message: ChatMessage) => void;
  onRetry: (id: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (isFirstRenderRef.current) {
      el.scrollTop = el.scrollHeight;
      isFirstRenderRef.current = false;
    }
  }, [messages.length]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || loadingOlder || !nextCursor) return;
    if (el.scrollTop < 80) onLoadOlder();
  };

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="h-full overflow-y-auto py-2"
    >
      {loadingOlder && (
        <p
          className="py-2 text-center text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Loading…
        </p>
      )}
      {pitchCard && <PitchCard pitch={pitchCard} />}
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          message={message}
          isOwn={message.senderUserId === currentUserId}
          onReply={() => onReply(message)}
          onRetry={() => onRetry(message.id)}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Write the composer**

```tsx
// components/chat/Composer.tsx
"use client";

import { useState, type KeyboardEvent } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import { ReplyPreviewBar } from "./ReplyPreviewBar";

export function Composer({
  replyTo,
  currentUserId,
  otherDisplayHandle,
  onCancelReply,
  onSend,
  onTyping,
}: {
  replyTo: ChatMessage | null;
  currentUserId: string;
  otherDisplayHandle: string;
  onCancelReply: () => void;
  onSend: (text: string) => void;
  onTyping: () => void;
}) {
  const [text, setText] = useState("");

  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText("");
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter-to-send only at desktop widths — mobile keyboards don't carry
    // the same modifier-friendly Enter convention. See design doc's Chat
    // thread pane section.
    if (event.key === "Enter" && !event.shiftKey && window.innerWidth >= 1024) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className="border-t border-(--border-subtle) pb-3 pt-2">
      {replyTo && (
        <ReplyPreviewBar
          senderLabel={
            replyTo.senderUserId === currentUserId ? "yourself" : otherDisplayHandle
          }
          content={replyTo.content}
          onDismiss={onCancelReply}
        />
      )}
      <div className="flex items-end gap-2 px-4">
        <textarea
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onTyping();
          }}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Message…"
          className="max-h-32 flex-1 resize-none rounded-xl bg-(--fern-700) px-4 py-3 text-sm text-(--sand-300) outline-none placeholder:text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        />
        <button
          type="button"
          onClick={submit}
          disabled={!text.trim()}
          className="flex-none rounded-full bg-(--sand-500) px-4 py-3 text-sm font-semibold text-(--fern-800) disabled:opacity-40"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Write the chat header (reveal button is inert until Task 14; overflow menu is inert until Task 15)**

```tsx
// components/chat/ChatHeader.tsx
"use client";

import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";

export function ChatHeader({
  displayHandle,
  onOpenReveal,
}: {
  displayHandle: string;
  onOpenReveal: () => void;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-(--border-subtle) px-2 py-2">
      <BackToMatchesLink />
      <p
        className="flex-1 truncate px-2 text-sm text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {displayHandle}
      </p>
      <button
        type="button"
        onClick={onOpenReveal}
        aria-label="Photo reveal"
        className="flex-none px-2 text-(--paper-dim)"
      >
        ◎
      </button>
    </div>
  );
}
```

- [ ] **Step 7: Write the thread component**

```tsx
// components/chat/ChatThread.tsx
"use client";

import { useState } from "react";
import { useChat } from "@/hooks/useChat";
import { useCurrentUser } from "@/components/matches/CurrentUserContext";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { Composer } from "./Composer";
import type { Message, PitchCardData, RevealStatus } from "@/lib/chatApi";

export function ChatThread({
  matchId,
  initialMessages,
  initialNextCursor,
  initialPitchCard,
  initialRevealStatus,
}: {
  matchId: string;
  initialMessages: Message[];
  initialNextCursor: string | null;
  initialPitchCard: PitchCardData | null;
  initialRevealStatus: RevealStatus;
}) {
  const me = useCurrentUser();
  const {
    messages,
    pitchCard,
    nextCursor,
    loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    replyTo,
    setReplyTo,
    notifyTyping,
  } = useChat(matchId, me.id, {
    messages: initialMessages,
    nextCursor: initialNextCursor,
    pitchCard: initialPitchCard,
  });
  const [revealOpen, setRevealOpen] = useState(false);
  void initialRevealStatus; // consumed starting Task 14
  void revealOpen; // consumed starting Task 14

  const displayHandle = pitchCard?.displayHandle ?? "…";

  return (
    <div className="flex h-full w-full flex-col">
      <ChatHeader displayHandle={displayHandle} onOpenReveal={() => setRevealOpen(true)} />
      <div className="flex-1 overflow-hidden">
        <MessageList
          messages={messages}
          pitchCard={pitchCard}
          currentUserId={me.id}
          nextCursor={nextCursor}
          loadingOlder={loadingOlder}
          onLoadOlder={loadOlder}
          onReply={setReplyTo}
          onRetry={retryMessage}
        />
      </div>
      <Composer
        replyTo={replyTo}
        currentUserId={me.id}
        otherDisplayHandle={displayHandle}
        onCancelReply={() => setReplyTo(null)}
        onSend={sendMessage}
        onTyping={notifyTyping}
      />
    </div>
  );
}
```

- [ ] **Step 8: Write the thread route**

```tsx
// app/matches/[matchId]/page.tsx
import { redirect } from "next/navigation";
import { getValidAccessToken } from "@/lib/server/session";
import { cmServerAuthedRequest } from "@/lib/server/cmServer";
import { ChatThread } from "@/components/chat/ChatThread";
import type { MessagePage, PitchCardData, RevealStatus } from "@/lib/chatApi";

export default async function ChatThreadPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const accessToken = await getValidAccessToken();
  if (!accessToken) redirect("/login");

  const [messagePage, pitchCard, revealStatus] = await Promise.all([
    cmServerAuthedRequest<MessagePage>(`/matches/${matchId}/messages`, {
      method: "GET",
      accessToken,
    }),
    cmServerAuthedRequest<PitchCardData | null>(`/matches/${matchId}/pitch`, {
      method: "GET",
      accessToken,
    }),
    cmServerAuthedRequest<RevealStatus>(`/matches/${matchId}/reveal-status`, {
      method: "GET",
      accessToken,
    }),
  ]);

  return (
    <ChatThread
      matchId={matchId}
      initialMessages={messagePage.messages}
      initialNextCursor={messagePage.nextCursor ?? null}
      initialPitchCard={pitchCard}
      initialRevealStatus={revealStatus}
    />
  );
}
```

- [ ] **Step 9: Verify**

Run: `npm run typecheck` — expect pass (the two `void` statements in `ChatThread` are deliberate — they silence "unused variable" until Task 14 wires them up; confirm no other errors).

Run: `npm run dev` with two test accounts that are matched with each other, logged in in two different browser profiles (or one normal + one incognito window). Open the same match's thread in both. Send a message from one — confirm it appears optimistically immediately on the sender's side, then confirm it arrives live on the other side without a refresh. Confirm the Pitch card renders at the top of the thread. Scroll up in a thread with more than one page of history (or temporarily lower the page size during testing) and confirm older messages load. Reply to a message (hover to reveal "Reply", click it, send) and confirm the quoted preview renders correctly on both sides.

- [ ] **Step 10: Commit**

```bash
git add components/chat/PitchCard.tsx components/chat/ReplyPreviewBar.tsx components/chat/MessageBubble.tsx components/chat/MessageList.tsx components/chat/Composer.tsx components/chat/ChatHeader.tsx components/chat/ChatThread.tsx app/matches/[matchId]/page.tsx
git commit -m "feat: chat thread UI, reply, and /matches/[matchId] route"
```

---

### Task 14: Photo reveal modal

**Files:**
- Create: `hooks/useReveal.ts`
- Create: `components/chat/RevealModal.tsx`
- Modify: `components/chat/ChatThread.tsx`

**Interfaces:**
- Consumes: `getChatSocket()` (Task 3), `getRevealStatus`/`getRevealedPhotos` (Task 6), `RevealStatus`/`RevealedPhoto` types (Task 6).
- Produces: `useReveal(matchId, initialStatus)` returning `{status, photos, loadingPhotos, error, requestReveal}`; `RevealModal({matchId, initialStatus, onClose})`.

- [ ] **Step 1: Write the reveal hook**

```ts
// hooks/useReveal.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { getChatSocket } from "@/lib/socket";
import { getRevealedPhotos } from "@/lib/chatApi";
import type { RevealedPhoto, RevealStatus } from "@/lib/chatApi";

// Web port of cm-app's hooks/useReveal.ts — reuses the chat thread's
// already-open socket rather than managing its own connection.
export function useReveal(matchId: string, initialStatus: RevealStatus) {
  const [status, setStatus] = useState<RevealStatus>(initialStatus);
  const [photos, setPhotos] = useState<RevealedPhoto[] | null>(null);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = getChatSocket();
    const handleRequested = (payload: { matchId: string }) => {
      if (payload.matchId !== matchId) return;
      setStatus((prev) => ({ ...prev, otherReady: true }));
    };
    const handleRevealed = (payload: { matchId: string }) => {
      if (payload.matchId !== matchId) return;
      setStatus({ selfReady: true, otherReady: true, revealed: true });
    };
    socket.on("photo:requested", handleRequested);
    socket.on("photo:revealed", handleRevealed);
    return () => {
      socket.off("photo:requested", handleRequested);
      socket.off("photo:revealed", handleRevealed);
    };
  }, [matchId]);

  useEffect(() => {
    if (!status.revealed || photos) return;
    setLoadingPhotos(true);
    getRevealedPhotos(matchId)
      .then((data) => setPhotos(data.photos))
      .catch(() => setError("Couldn't load photos."))
      .finally(() => setLoadingPhotos(false));
  }, [status.revealed, matchId, photos]);

  const requestReveal = useCallback(() => {
    setStatus((prev) => ({ ...prev, selfReady: true }));
    getChatSocket().emit("photo:request", { matchId });
  }, [matchId]);

  return { status, photos, loadingPhotos, error, requestReveal };
}
```

- [ ] **Step 2: Write the reveal modal**

```tsx
// components/chat/RevealModal.tsx
"use client";

import { useReveal } from "@/hooks/useReveal";
import type { RevealStatus } from "@/lib/chatApi";

export function RevealModal({
  matchId,
  initialStatus,
  onClose,
}: {
  matchId: string;
  initialStatus: RevealStatus;
  onClose: () => void;
}) {
  const { status, photos, loadingPhotos, error, requestReveal } = useReveal(
    matchId,
    initialStatus,
  );

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-(--fern-700) p-5">
        <div className="flex items-center justify-between">
          <p
            className="text-base text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-heading)" }}
          >
            Photo reveal
          </p>
          <button type="button" onClick={onClose} className="text-(--paper-dim)">
            ×
          </button>
        </div>

        {status.revealed ? (
          <div className="mt-4 flex gap-2 overflow-x-auto">
            {loadingPhotos && (
              <p className="text-sm text-(--paper-dim)">Loading photos…</p>
            )}
            {error && <p className="text-sm text-(--danger)">{error}</p>}
            {photos?.map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.position}
                src={photo.photoUrl}
                alt="Revealed profile"
                className="h-48 w-36 flex-none rounded-xl object-cover"
              />
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <p
              className="text-sm text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {status.selfReady
                ? "Waiting for them to reveal too."
                : status.otherReady
                  ? "They're ready to reveal. Reveal your photos too?"
                  : "Reveal photos once you're both ready. This can't be undone."}
            </p>
            <button
              type="button"
              onClick={requestReveal}
              disabled={status.selfReady}
              className="mt-4 w-full rounded-full bg-(--sand-500) py-3 text-sm font-semibold text-(--fern-800) disabled:opacity-40"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {status.selfReady ? "Waiting…" : "Reveal photos"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Wire the modal into `ChatThread`**

In `components/chat/ChatThread.tsx`:
- Add the import: `import { RevealModal } from "./RevealModal";`
- Remove the two `void ...;` lines added in Task 13.
- Add, right before the closing `</div>` of the component's returned JSX (after `<Composer .../>`):

```tsx
      {revealOpen && (
        <RevealModal
          matchId={matchId}
          initialStatus={initialRevealStatus}
          onClose={() => setRevealOpen(false)}
        />
      )}
```

- [ ] **Step 4: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev` with two matched test accounts in two sessions. In session A, open the thread and click the reveal icon — confirm the modal shows "Reveal photos once you're both ready." and tapping "Reveal photos" switches it to "Waiting…". In session B, open the same thread's reveal modal — confirm it shows "They're ready to reveal." live (no refresh needed) once A has consented, then click "Reveal photos" in B — confirm both sessions' modals switch to showing the revealed photo carousel live.

- [ ] **Step 5: Commit**

```bash
git add hooks/useReveal.ts components/chat/RevealModal.tsx components/chat/ChatThread.tsx
git commit -m "feat: add mutual photo reveal modal"
```

---

### Task 15: Unmatch / Block / Report overflow menu

**Files:**
- Create: `components/chat/ConfirmDialog.tsx`
- Create: `components/chat/OverflowMenu.tsx`
- Modify: `components/chat/ChatHeader.tsx`
- Modify: `components/chat/ChatThread.tsx`

**Interfaces:**
- Consumes: `getChatSocket()` (Task 3).
- Produces: `ConfirmDialog({title, body, confirmLabel, onConfirm, onCancel})`; `OverflowMenu({matchId, onClose})` — emits `unmatch:user`/`block:user`/`report:user`, navigates to `/matches` only on a confirmed `match:ended` for this match, surfaces an inline error (menu stays open) on `room:error`.

- [ ] **Step 1: Write the confirm dialog**

```tsx
// components/chat/ConfirmDialog.tsx
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-(--fern-700) p-5">
        <p
          className="text-base text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          {title}
        </p>
        <p
          className="mt-2 text-sm text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {body}
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="text-sm text-(--paper-dim)">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="text-sm font-semibold text-(--danger)"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Write the overflow menu — failure is surfaced, not swallowed, and the menu only closes on a confirmed outcome**

```tsx
// components/chat/OverflowMenu.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getChatSocket } from "@/lib/socket";
import { ConfirmDialog } from "./ConfirmDialog";

type Action = "unmatch" | "block" | "report" | null;

export function OverflowMenu({
  matchId,
  onClose,
}: {
  matchId: string;
  onClose: () => void;
}) {
  const [confirming, setConfirming] = useState<Action>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanupRef.current?.(), []);

  const fire = (action: Exclude<Action, null>) => {
    setPending(true);
    setError(null);
    const socket = getChatSocket();
    const eventName =
      action === "unmatch"
        ? "unmatch:user"
        : action === "block"
          ? "block:user"
          : "report:user";
    const payload =
      action === "report" ? { matchId, reason: "other" } : { matchId };

    const handleEnded = (endedPayload: { matchId: string }) => {
      if (endedPayload.matchId !== matchId) return;
      cleanup();
      router.push("/matches");
    };
    const handleError = (errPayload: { message?: string }) => {
      cleanup();
      setPending(false);
      setError(errPayload.message ?? "Something went wrong. Please try again.");
    };
    const cleanup = () => {
      socket.off("match:ended", handleEnded);
      socket.off("room:error", handleError);
      cleanupRef.current = null;
    };

    socket.on("match:ended", handleEnded);
    socket.on("room:error", handleError);
    cleanupRef.current = cleanup;
    socket.emit(eventName, payload);
    setConfirming(null);
  };

  return (
    <>
      <div className="absolute right-0 top-9 z-20 w-44 rounded-lg bg-(--fern-700) py-1 shadow-xl">
        {error && (
          <p className="px-3 py-2 text-xs text-(--danger)">{error}</p>
        )}
        <button
          type="button"
          onClick={() => setConfirming("unmatch")}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-sm text-(--paper-dim) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Unmatch
        </button>
        <button
          type="button"
          onClick={() => setConfirming("block")}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-sm text-(--paper-dim) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Block
        </button>
        <button
          type="button"
          onClick={() => setConfirming("report")}
          disabled={pending}
          className="block w-full px-3 py-2 text-left text-sm text-(--danger) hover:bg-(--fern-600) disabled:opacity-40"
        >
          Report
        </button>
        <button
          type="button"
          onClick={onClose}
          className="block w-full px-3 py-2 text-left text-xs text-(--paper-dim) hover:bg-(--fern-600)"
        >
          Close
        </button>
      </div>
      {confirming === "unmatch" && (
        <ConfirmDialog
          title="Unmatch?"
          body="This ends the conversation for both of you. This can't be undone."
          confirmLabel="Unmatch"
          onConfirm={() => fire("unmatch")}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming === "block" && (
        <ConfirmDialog
          title="Block this person?"
          body="They won't be able to match with you again. This can't be undone."
          confirmLabel="Block"
          onConfirm={() => fire("block")}
          onCancel={() => setConfirming(null)}
        />
      )}
      {confirming === "report" && (
        <ConfirmDialog
          title="Report this person?"
          body="This ends the match and sends a report to the Laazo team. This can't be undone."
          confirmLabel="Report"
          onConfirm={() => fire("report")}
          onCancel={() => setConfirming(null)}
        />
      )}
    </>
  );
}
```

- [ ] **Step 3: Wire the menu into `ChatHeader`**

Replace the full contents of `components/chat/ChatHeader.tsx` with:

```tsx
// components/chat/ChatHeader.tsx
"use client";

import { useState } from "react";
import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";
import { OverflowMenu } from "./OverflowMenu";

export function ChatHeader({
  matchId,
  displayHandle,
  onOpenReveal,
}: {
  matchId: string;
  displayHandle: string;
  onOpenReveal: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 border-b border-(--border-subtle) px-2 py-2">
      <BackToMatchesLink />
      <p
        className="flex-1 truncate px-2 text-sm text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {displayHandle}
      </p>
      <button
        type="button"
        onClick={onOpenReveal}
        aria-label="Photo reveal"
        className="flex-none px-2 text-(--paper-dim)"
      >
        ◎
      </button>
      <div className="relative flex-none">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="More options"
          className="px-2 text-(--paper-dim)"
        >
          ⋯
        </button>
        {menuOpen && (
          <OverflowMenu matchId={matchId} onClose={() => setMenuOpen(false)} />
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Pass `matchId` from `ChatThread`**

In `components/chat/ChatThread.tsx`, update the `<ChatHeader .../>` usage to:

```tsx
      <ChatHeader
        matchId={matchId}
        displayHandle={displayHandle}
        onOpenReveal={() => setRevealOpen(true)}
      />
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck` — expect pass.

Run: `npm run dev` with two matched test accounts. In one session, open the overflow menu, click "Unmatch," confirm in the dialog — confirm you're navigated to `/matches` and the match no longer appears in your list. In the other session (left open the whole time), confirm the match disappears from their list live too, with no page reload. Repeat the same check for Block (using a fresh pair of test accounts, since block/report end the match permanently) and confirm the reported/blocked account only sees a generic removal, not a "you were blocked" message. Also test the failure path: temporarily disconnect the realtime connection (e.g. stop the local `apps/realtime` process) and confirm clicking Unmatch shows an inline error in the menu instead of silently doing nothing.

- [ ] **Step 6: Commit**

```bash
git add components/chat/ConfirmDialog.tsx components/chat/OverflowMenu.tsx components/chat/ChatHeader.tsx components/chat/ChatThread.tsx
git commit -m "feat: add unmatch/block/report overflow menu"
```

---

### Task 16: Full end-to-end verification pass

**Files:** none (verification only)

**Interfaces:** none

- [ ] **Step 1: Full typecheck**

Run: `npm run typecheck` from a clean state (no uncommitted changes) — expect zero errors across the whole feature.

- [ ] **Step 2: Fresh-onboarding-to-chat walkthrough**

Using a brand-new test account: complete signup and onboarding end to end, confirm you land on `/welcome` exactly once, click Continue, confirm you land on `/matches`. Log out, log back in with the same account, confirm you land directly on `/matches` (never `/welcome` again).

- [ ] **Step 3: Desktop two-pane walkthrough (≥ 1024px width)**

Matches list and an open thread (or the "Select a conversation" placeholder) show side by side. Profile avatar opens the rail as an overlay; Profile/Review/Logout all work. Sending, receiving, typing, reply, reveal, and unmatch/block/report all behave as verified in their own tasks, now exercised together in one session without reloading between them.

- [ ] **Step 4: Mobile single-pane walkthrough (< 1024px width, or real phone browser on the same network as your dev server)**

`/matches` shows only the list. Opening a match shows only the thread, full-screen, with a working "‹ Matches" back link. The list's live state (a new message arriving in a different match while a thread is open) is still reflected the moment you navigate back to the list — confirming the "list stays mounted" behavior from the design doc, not just a fresh reload.

- [ ] **Step 5: Empty/waitlist states**

With test accounts (or by temporarily manipulating `admissionStatus`/`waitlisted` server-side if that's how your test fixtures work) covering all four states, confirm the exact copy from Global Constraints renders in the matches list for each, and that a paused account also shows the persistent banner regardless of whether it has existing active matches.

- [ ] **Step 6: Final commit**

If any fixes were needed during this pass, commit them individually with descriptive messages following the same pattern as the tasks above. If no fixes were needed, no commit is needed for this task.

---

## Notes for the executor

- Tasks 1–7 are pure infrastructure and can be executed and verified in isolation before any UI exists.
- Tasks 8–10 (matches list) and Tasks 11–15 (chat thread) are each internally sequential, but the matches-list branch and the chat-thread branch don't depend on each other until Task 13's route needs `CurrentUserContext` from Task 9 — keep that ordering.
- Every `…`/`’`/`×`/`◎`/`⋯`/`‘`/`›` escape in the code blocks above is a literal Unicode character (ellipsis, curly apostrophe, multiplication sign used as a close icon, circled dot, midline ellipsis, single curly quote, single right-pointing angle quote) — type them as the actual character in the file, not the escape sequence.
