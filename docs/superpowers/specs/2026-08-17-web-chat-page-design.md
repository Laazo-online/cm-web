# cm-web: Matches + Chat Page — Design

## Status

Approved by user 2026-08-17. Ready for implementation planning.

## Context

cm-web's onboarding flow is complete, but there is no post-onboarding surface yet — a fully onboarded user currently lands on `/welcome`, a static "You're in. The rest of laazo is coming soon." placeholder. cm-app (the Expo mobile client) already has the real post-onboarding product: a bottom-tabbed **Matches** list, a per-match **Chat** thread (Pitch card, realtime messaging, typing indicators, mutual photo reveal, reply, unmatch/block/report), a **You** profile tab, and a **Review** feedback tab.

This spec covers building cm-web's first real post-onboarding surface: the matches list and chat thread, desktop-native but phone-browser compatible, carrying the same fern/sand product identity and functional behavior as cm-app. Profile and Review get stub pages this round — their real content is a follow-up.

## Scope

**In scope:**
- Matches list (active matches, waitlist/pause/clearance states, live updates)
- Chat thread (Pitch card, realtime messaging, typing, reply, mutual photo reveal, unmatch/block/report)
- Left-rail navigation shell (Profile/Review/Logout), opened from a profile avatar
- The one-time post-onboarding interstitial fix at `/welcome`
- Realtime (Socket.IO) wiring for cm-web, including the browser-token resolution needed to support it
- Responsive behavior: desktop two-pane, phone-browser single-pane

**Out of scope (follow-up work):**
- Real Profile (account/settings) page content — stub only this round
- Real Review (feedback) page content — stub only this round
- Any change to cm-server's API/socket contract — this is a pure client build against the existing contract

## Routing

### The `/welcome` interstitial bug

Today, `resolveOnboardingRoute()` (`lib/onboarding.ts`) sends every completed user to `/welcome` — including a user logging back in weeks later (`AuthFlow.tsx`'s `finish()` → `/onboarding` → this resolver). That means a returning user sees the "You're in" placeholder on every login, forever. This is a latent bug once a real destination exists, not a design choice to preserve.

**Fix:**
- `app/onboarding/photos/page.tsx`'s completion handler keeps `router.push("/welcome")` — this is the one genuine "just finished onboarding" moment. `/welcome` stays as today's interstitial, plus a "Continue" CTA that pushes to `/matches`.
- `resolveOnboardingRoute()`'s `completed` case changes from `/welcome` to `/matches` — so login, session-resume, and any other status-resolution path go straight to the real app and never re-show the interstitial.

### New route structure

```
app/matches/
  layout.tsx         — shell: left rail, profile avatar, list+thread pane toggle
  page.tsx            — matches list (default view)
  [matchId]/
    page.tsx           — chat thread for one match
  profile/
    page.tsx            — stub ("coming soon")
  review/
    page.tsx            — stub ("coming soon")
```

`app/matches/layout.tsx` and both `page.tsx` route components are Server Components that SSR auth-guard via `getValidAccessToken()` (same pattern as `app/onboarding/page.tsx`), redirecting to `/login` if unauthenticated, and fetch their initial data server-side. `layout.tsx` renders a single client component, `MatchesShell`, passing the auth-derived data down as props — `MatchesShell` is what actually owns the left rail, the profile avatar, and the pane-visibility toggle described in Responsive Behavior below (which needs `usePathname()`, a client-only hook). The Server/Client split stays exactly at that boundary: everything above it (auth, initial data fetch) is server-only; everything interactive is inside `MatchesShell` and its children.

## Left rail

A client component, closed by default. Opens when the profile avatar (fixed top-left, always rendered regardless of which pane is active) is clicked.

- **Desktop**: opens as an overlay over the matches-list pane.
- **Mobile**: opens as a full-height slide-in drawer.
- Contains three items: **Profile** → `/matches/profile` (stub), **Review** → `/matches/review` (stub), **Logout** → calls `useAuth().logout()`, then redirects to `/login`. Logout is included this round specifically because it is otherwise the *only* place a signed-in web user could log out — the stub Profile page doesn't carry it yet.

## Data & auth layer

### Existing token flow (unchanged)

cm-web's access token lives only in an `httpOnly` cookie (`cm_at`, set by `lib/server/session.ts`), refreshed silently server-side via `getValidAccessToken()` using the rotating `cm_rt` refresh cookie. Every existing HTTP call to cm-server — direct server-to-server (`cmServerRequest`) or client-triggered-but-server-proxied (`cmServerAuthedRequest`, `/api/onboarding/[...path]`) — keeps the access token server-side. Browser JS never reads it today.

### New: Socket.IO needs a browser-held token

Per cm-server's Socket.IO contract, the client connects **directly** from the browser to the realtime server with `{ auth: { token } }` in the handshake — evaluated by `socket.io-client` running in the tab. There is no server-proxy step available for this, unlike HTTP.

**Resolution:** add `GET /api/auth/socket-token`, a thin Next.js route handler that calls the existing `getValidAccessToken()` server-side (same silent-refresh behavior) and returns `{ accessToken }`. A new `lib/socket.ts` (mirroring cm-app's own `lib/socket.ts`) calls this endpoint lazily inside `socket.io-client`'s `auth` callback, fresh on every connect/reconnect. The token is held only in memory for the life of the tab — never written to `localStorage`, `sessionStorage`, or a cookie. This extends the *existing* access-token trust model (already in-memory-only in cm-app, a short-lived ~10-minute JWT) to the one surface that structurally requires browser-held credentials, without touching the refresh-token protection or the HTTP proxy pattern for anything else.

### Layering convention (new for cm-web)

cm-web has no documented layering convention yet. This feature introduces cm-app's discipline:

```
app/          route screens — compose hooks + components, SSR data fetch + auth guard
  ↑
components/   presentational only — no data fetching, no socket calls
  ↑
hooks/        useMatches, useChat — state + socket event wiring, business logic
  ↑
lib/          socket.ts (singleton), matches/chat API thin clients — no React state
```

## Matches list pane

- `app/matches/page.tsx` fetches the initial `GET /matches?status=active` and `GET /users/me` server-side via `cmServerAuthedRequest`, passed as props to a client component. This avoids the on-device cache cm-app needed purely to dodge a cold-start blank spinner (`AsyncStorage` snapshot) — SSR already solves that for web.
- `hooks/useMatches.ts` (ported from cm-app's `useMatches.ts`, adapted to a browser socket lifecycle) takes over: joins each match's room, listens for `match:found`, `message:new`, `typing:start`/`stop`, `photo:requested`/`revealed`, `match:ended`, and `connect`/`disconnect` (triggering a reload-on-reconnect via a `missedLiveUpdatesRef`-style flag — a broadcast during a disconnect has no redelivery, since cm-server's outbox marks it "delivered" the instant it's emitted regardless of whether anyone received it).
- Because the list pane stays mounted (see Responsive behavior below) underneath the thread route rather than unmounting, this hook's live state persists naturally across opening/closing a thread on both desktop and mobile — no read-cursor/cache plumbing required to keep it in sync.
- Each row: other participant's `displayHandle` + Pitch snippet (or latest message preview once one exists), unread dot, inline typing indicator. Clicking a row calls `markSeen(matchId)` immediately, then navigates to `/matches/[matchId]`.
- **Empty/waitlist states mirror cm-app's `EmptyState` priority order and copy verbatim**, so the product voice doesn't drift between platforms:
  1. `admissionStatus === 'on_pause'` → persistent paused banner, takes priority over the empty-state copy below it.
  2. `admissionStatus === 'pending_clearance'` → "You're on the waiting list." + invite-friends copy.
  3. `waitlisted === true` (only meaningful once `admissionStatus === 'admitted'`) → "You're in line." + fairness copy.
  4. Default (admitted, not waitlisted, zero matches) → "Nothing yet - good." + intentional-matching copy.

## Chat thread pane

- `app/matches/[matchId]/page.tsx` fetches the initial message page, Pitch card data (`GET /matches/:matchId/pitch`), and reveal status server-side, passed as props. `hooks/useChat.ts` (ported from cm-app's) takes over.
- **Optimistic send**: generate `clientMessageId` → push local entry with `status: 'sending'` → reconcile on the server's `message:sent`/echoed `message:new`, or mark failed on `message:error` (matched by `clientMessageId`, with retry reusing a fresh id).
- **Typing indicator**: emit `typing:start`/`stop` on input (debounced); listen for the other side's.
- **Reconnect resync**: use the `since` delta-mode endpoint against the newest known message watermark, merge by id rather than trusting the socket alone.
- **Pitch card**: pinned at the top of the thread, shown whether or not messages exist yet — same placement as cm-app.
- **Message list**: plain scrollable column, "load older" triggered on scroll-to-top via cursor pagination (`GET .../messages?cursor=`). No virtualization library — this product caps at 3 active matches with casual 1:1 volume, so a windowed-list dependency isn't justified.
- **Composer**: multiline field + send button. Desktop: Enter-to-send, Shift+Enter for newline. Mobile web: send-button tap only (no Enter-to-send convention on mobile keyboards).
- **Reply**: ported as-is from `lib/chatReply.ts` — a client-only convention with no server/schema involvement. The quoted message (sender + truncated text) is embedded as an invisible zero-width-space-delimited JSON header ahead of the real typed text in the plain `content` string; `parseMessageContent` strips it back off on render, and anything not carrying the marker (pre-feature messages) parses as plain text. Trigger differs from cm-app's swipe gesture, which has no web equivalent: hovering a message (desktop) or tapping it (mobile, no hover available) reveals a reply icon; selecting it renders a dismissible "Replying to X" preview bar above the composer, and `buildReplyContent` runs on send.
- **Reveal flow**: presented as a modal/panel over the thread (opened from the header's eye icon or the profile-row) rather than porting cm-app's separate `/reveal/[id]` route — more natural for a web overlay pattern. Same mechanics underneath: `GET reveal-status`, `photo:request` emit, `GET photos` once mutual, photo carousel with per-slide retry-on-load-failure.
- **Unmatch / Block / Report**: header overflow menu, each a confirm-dialog-gated Socket.IO emit (`unmatch:user`/`block:user`/`report:user`). On success, navigate back to `/matches`.

## Responsive behavior

- One breakpoint (Tailwind `lg`, 1024px) separates desktop two-pane from mobile single-pane. CSS-driven via Tailwind classes, not JS viewport detection.
- To preserve "list stays mounted, socket state persists" on mobile too, `MatchesShell` always mounts **both** the list pane and `{children}` (the thread pane, empty/placeholder when no match is open). Which one is *visible* is a Tailwind class toggle keyed off `usePathname()` (does the current route have a `[matchId]` segment):
  - `lg`+: both shown side by side, always.
  - Below `lg`: only the "active" one is shown (`hidden` on the other) — list active on `/matches`, thread active on `/matches/[matchId]`.
- The thread pane's header renders a back arrow, `lg:hidden` only, calling `router.push('/matches')` — desktop never needs it since the list is already visible there.
- Left rail overlay-vs-drawer behavior per the Left Rail section above.

## Visual system

Reuses existing infrastructure rather than introducing new tokens:

- `app/globals.css` already defines the full fern/sand palette as CSS variables (`--fern-800/700/600`, `--sand-500/400/300`), explicitly commented as matching cm-app's shipped theme. No gradients, per the same rule cm-app already holds to.
- `components/landing/ChatBubble.tsx` and `TypingIndicator.tsx` (built for the marketing page's phone mockup) already encode cm-app's exact bubble rule — sand-filled bubble with dark fern text for own messages, fern-600 bubble with sand text for received ones — and are reused directly for the real thread rather than rewritten.
- Net-new components (profile avatar button, rail overlay/drawer, matches-list row, Pitch card, composer, reveal modal, overflow menu) are built with Tailwind + the existing CSS variables, following the same solid-fill/one-accent/no-gradient rule.
- Typography reuses the existing `--font-lz-sans`/`--font-lz-heading`/`--font-lz-mono` variables — no new font loading.

## Error handling

- HTTP failures (initial SSR fetch, any client-side refetch) follow cm-web's existing pattern: typed `CmServerError`/`ApiError`-equivalent, user-facing message, no raw server strings surfaced.
- Socket failures: `connect_error` with `data.code === "AUTH_ERROR"` means the current token will never succeed — re-fetch from `/api/auth/socket-token` rather than retrying with backoff (mirrors cm-app's `lib/socket.ts` contract handling). Any other `connect_error` backs off normally.
- A dropped connection triggers the same reload-on-reconnect catch-up as cm-app's `useMatches`/`useChat`, so a client never silently misses a match/message delivered while offline.
- Destructive actions (unmatch/block/report) are confirm-dialog-gated and their failure is surfaced, not swallowed — consistent with cm-app's rule that a genuinely destructive user-initiated action must never fail silently.

## Testing

- Manual verification in a real browser at both desktop and phone-browser widths (dev server), exercising: matches list load + all four empty/waitlist states (may require test accounts in each `admissionStatus`), opening a thread, sending/receiving a message live between two sessions, typing indicator, reply, reveal flow end to end, unmatch/block/report, logout via the rail, and the `/welcome` → `/matches` one-time-interstitial-then-never-again behavior across a fresh onboarding completion vs. a subsequent login.
- No existing automated test suite in cm-web to extend; this matches the current state of the repo rather than being a gap introduced by this feature.

## Open questions for implementation planning

None — all decisions in this document were resolved during design review.
