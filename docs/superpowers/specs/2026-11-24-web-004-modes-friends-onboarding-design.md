# WEB-004: mode selection, Friends onboarding and secondary activation

Date: 2026-11-24. Task branch: `feat/web-004-modes-friends-onboarding`. Base: `dev` at `9df1ace1b7f7a81bb42b318eb2a684f8e7f335e1`.

Revision 2 clarifies long-running submission recovery, parallel nested-page authorization and direct-route account availability after independent design review; scope and server contracts are unchanged.

## Outcome and authority

A new account chooses Dating or Friends. A returning account reaches its completed mode or the exact server-recorded unfinished flow. An account with one completed mode can activate the other, leave that activation, and return to its working mode. Friends-only accounts have a usable account destination without being sent into Dating or offered unfinished Friends features.

The sole workflow/progress source is [WEB_PARITY.md](../../WEB_PARITY.md). The user has authorized design, plan and autonomous implementation through one human-reviewed PR; these documents add no approval gate or parallel roadmap. Terra implements, with fresh independent Sol reviews before the coordinator opens the PR. No application changes are part of this planning revision.

Server `cm-server` at `9686480` defines contracts. Native `cm-app` at `fix/friends-unmatch` `6e85f06` defines UX intent. Existing WEB-002 journey ownership and WEB-003 session behavior are constraints. This PR changes only cm-web, adds no dependency or framework, and requires no database migration.

## Evidence and contracts

| Concern | Verified source | Required web behavior |
| --- | --- | --- |
| Mode choice | app `app/(auth)/choose-mode.tsx` | Two exclusive options, descriptions and disabled Continue until selected; explain the other mode can be enabled later. |
| Returning/resuming | app `lib/onboarding.ts`, `resolveOnboardingRoute` and `resolveDatingStepRoute` | Completed Dating wins ordinary entry, then completed Friends; only then consider unfinished attempts. Explicit secondary activation uses the requested mode's own step resolver. |
| Completion/start signals | server `packages/onboarding/src/onboarding.service.ts`, `getOnboardingStatus`, `markDatingOnboardingStarted`, `markFriendsOnboardingStarted`; `apps/api/src/routes/onboarding.routes.ts` | GET `/onboarding/status` includes Dating status/step, `nextTraitQuestionId`, `profileStatus`, `friends: {completed, started}`, `dating: {started}`. POST `/onboarding/start` and `/onboarding/friends/start` return `{status: "started"}` and record selection before the first answer/profile save. |
| Friends catalog | server `friends-questions.ts`; GET `/onboarding/friends/questions` | Load `{questions: [{key,text}]}` from the server. Current catalog has seven questions; choose three distinct keys. Do not duplicate catalog text/constants in web. |
| Friends submit | server `onboarding.routes.ts`, `schemas/onboarding.schema.ts`, `OnboardingService.submitFriendsAnswers` | POST `/onboarding/friends/answers` body is exactly `{answers: [{questionKey,answerText}, ...]}` with exactly three distinct catalog keys and strings of length 1–2000. Web trims and rejects whitespace-only values before submission. No gender, preference, DOB, trait or photo prerequisite for Friends. Successful service result is `{status: "completed"}`. |
| Friends readiness | server `OnboardingRepository.hasReviewedFriendsCard` | `friends.completed` requires exactly three stored Friends answer rows AND the Friends pitch. Generation/review and writes run synchronously. A failed request may already have assigned a handle; neither handle nor Dating `profileStatus` proves Friends readiness. Current service/comments still contain historical pitch-only descriptions; use the actual status implementation. |
| Friends UX | app `app/(auth)/friends-onboarding/questions.tsx` and `done.tsx` | Pick three, answer one at a time, retain earlier answers on Back/error, show pending completion, verify Friends readiness before enabling entry, and land on the mode just completed even if Dating is also active. |
| Secondary activation | app `app/(tabs)/you.tsx`, `handleActivateDating`, `handleActivateFriends`; tab gating in `_layout.tsx` | Fetch fresh status before entering a requested mode. Already complete means enter it; incomplete Dating resumes its own saved step. The original completed mode remains reachable. |
| Account and admission state | server `packages/users/src/users.service.ts`, `UserProfileView`, `toAdmissionStatus`, `toView`; `packages/db/src/schema/users.ts` | GET `/users/me` supplies `id`, nullable `displayHandle`, `status` (active/paused/suspended/deleted), `profileStatus`, `pausedReason`, `lookingFor`, `waitlisted`, `admissionStatus` (on_pause/pending_clearance/admitted). Read account state separately from mode completion. |
| Dating generation | server `OnboardingService.completePhotos` | Dating completion is recorded before synchronous pitch generation finishes. Response `profileStatus` can remain `pending` after success or be `failed`; fresh status/user reads define current readiness. Retryable failures may be retried by the server cron. Do not resubmit photos to retry generation or promise a recovery time. |

## Routing policy

Keep `/onboarding` as the SSR dispatcher used after login, signup and reset. Extend the status DTO and introduce pure mode/step resolution helpers shared by SSR and client consumers. Validate required status fields at the boundary; missing/malformed Friends/start fields produce a retryable status error instead of guessing that a mode is completed. Preserve the established defensive Dating step fallback and legacy photo prerequisite checks.

Ordinary entry uses this ordered policy:

1. `onboardingStatus === "completed"` → `/matches`.
2. `friends.completed === true` → `/friends`.
3. Dating `onboardingStep !== "not_started"` → exact Dating step.
4. `dating.started === true` → `/onboarding/profile-basics`.
5. `friends.started === true` → `/onboarding/friends/questions`.
6. Otherwise → `/onboarding/choose-mode`.

For explicit Dating activation, ignore Friends' completed short circuit: `not_started` → profile-basics; `profile_basics` → open-questions; `open_answers` → trait-questions; `trait_select` → photos only when `nextTraitQuestionId === null`, otherwise trait-questions; `photos` → photos; completed → matches. Friends activation enters Friends if complete, otherwise Friends questions. When both modes are incomplete and both started, Dating has native precedence. An incomplete secondary mode never hijacks ordinary entry from an existing completed mode.

Route set:

| Path | Responsibility |
| --- | --- |
| `/onboarding/choose-mode` | Initial choice and durable start acknowledgment before navigating. |
| `/onboarding/friends/questions` | Friends catalog, pick/answer flow, submission and recoverable draft. |
| `/onboarding/friends/done` | Server-verified completion interstitial; Continue to Friends, never an Explore link. |
| Existing Dating onboarding paths | Exact Dating resume, durable start, original-mode return when applicable. |
| `/friends` | Minimal completed Friends account landing, account/mode state, secondary Dating activation and completed-mode navigation. |
| `/matches/profile` | Replace the literal profile stub with a small mode/account status and Friends activation surface. Full profile/settings remain WEB-005. |
| `/welcome` | Preserve Dating completion destination, but gate/refresh current readiness and use truthful current state instead of unconditional success copy. |

The Friends paths are nested under `/onboarding` to inherit its journey provider and existing private route coverage. `/friends` must be added together to the Proxy matcher, `/api/auth/recover` safe return whitelist and `isProtectedPath` client handling. No broad return URL allowance. Preserve query strings and bounded `__cm_retry` behavior. Next layouts and pages render in parallel: share a render-scoped mode gate with nested Dating data loaders, including messages/pitch/reveal-status, so the layout redirect cannot race those requests. Test concrete nested match URLs for fresh and Friends-only accounts.

Direct route handling must not bypass completion checks or loop: completed Friends visiting questions gets the Friends destination rather than a retake; premature Done has a checking state and an actionable route back to questions; incomplete `/friends` goes through the canonical dispatcher; a Friends-only visit to `/matches` (including nested Dating pages) is redirected before fetching a Dating match list or opening its sockets. The Dating layout checks mode eligibility before requesting matches. A completed mode remains navigable even while another is pending. A completed Dating visit to an old onboarding URL must resolve to the active destination rather than overwrite onboarding or strand the account. This PR does not add retakes.

## State ownership and request safety

Extend the mounted onboarding journey rather than introducing module-global mutable caches. Own the status subject pin, Friends selection/answer draft, submit/checking state and secondary return context there; preserve the existing trait queue and its failure precedence. Friends draft state survives the questions-to-done-to-retry transition while that journey is mounted. No answer persistence in localStorage, cookies or a global queue. Reload uses durable server start/completion signals; unsent answers may need re-entry because the server has no partial Friends draft endpoint.

Submission ownership must survive expected exits from that mounted journey: reserve a subject/auth-generation-scoped operation before sending and let re-entry join or inspect it. Only bounded in-flight/outcome metadata may outlive the draft; do not keep answers in a permanent global cache. Distinguish a successful acknowledgment awaiting readiness (status-only recovery), an ambiguous transport outcome (bounded readiness before explicit retry), and a definite rejection (retain the real error and permit correction/retry). Share the three automatic readiness attempts across the transition to Done; entering Done must not silently add a fourth. A full reload has no server idempotency/in-flight contract to consult, so fresh status reduces but cannot eliminate duplicate-write ambiguity across reloads, tabs or independent runtimes.

Every asynchronous mode action captures both the initiating subject and `authGeneration()`. Before applying results, showing success, updating state or navigating, check generation, mounted/current request ownership and the journey pin. `sessionJson` rejects stale body consumption, but callers still must suppress late callback/navigation/error writes. Cancel or ignore replaced loads; an older status response must not erase a later confirmed completion. Prefer fresh no-store status reads and local explicit completion acknowledgment over permanent browser caches. If a shared mode snapshot is introduced for the shell, key it by subject and generation, discard it on auth transition, and prevent older reads from overwriting newly confirmed state.

Continue using `/api/onboarding/*` and `/api/cm/*`; never expose tokens. Status supplies the existing `x-onboarding-subject` response header. Extend BFF scoped-path checks to Friends catalog/start/answers and Dating start/profile-basics/open-answer actions used by this flow, in addition to the existing trait/photo paths. Update every affected caller to pin from status and send the subject. Reject absent/mismatched subject with 409 before an upstream mutation and recheck on the existing one-401 replay. This header only associates delayed calls with a journey; upstream validated JWT authentication still determines the acting user. Scope the catalog read as well so delayed catalogs cannot populate another account's draft.

Choice Continue awaits a confirmed start result and offers visible retry if it fails. Direct first-step visits also record start once the account and status are confirmed, avoiding the native best-effort gap. Onboarding status omits account availability; confirm same-subject `/users/me` before direct choice/setup and before start or submit. Suppress activation/writes for suspended/deleted/unavailable accounts, preserve legitimate paused access, and show actionable unavailable/error state for `USER_NOT_FOUND` 404 without sending starts or answers. This is presentation of authoritative account state, not a replacement for backend authorization. Disable duplicate submissions. Allow switching modes via choice only when there is no completed mode; use fresh status rather than assuming a changed choice erases previous started flags. Starting the secondary mode does not clear existing completion or force preference/profile mutation.

Secondary return UI derives its available destination from confirmed status: return to `/matches` when Dating was already completed, or `/friends` when Friends was already completed. Carry that context across all Dating steps and Friends pages through the journey; rederive it after reload. Do not trust arbitrary `return` query strings or copy Expo history reset behavior. The ordinary dispatcher and explicit activation have deliberately different policies.

## Friends interaction and recovery

Show a visible catalog loading state, readable network/server error and Retry. Validate a nonempty unique-key catalog with at least three usable entries; malformed/empty catalogs show an actionable error, not a blank picker. The current seven entries come from the endpoint. Selection stops at three; keyboard users can inspect and toggle each selected option, with clear selection count. Answer pages show progress, an associated textarea label, 2000-character limit, Back, and Continue/Finish disabled for trimmed empty text. Back to picking keeps entered answers for still-selected keys; submission uses only selected keys in their chosen order.

Use a blocking final submit with visible “Setting up your Friends profile” state; this is a browser adaptation of the native optimistic Done flow. Keep the draft mounted until success is confirmed. The existing authenticated upstream budget is 10 seconds, while Friends review permits a 15-second attempt plus one retry. Use an appropriately scoped Friends submission budget where supported and bounded non-mutating readiness checks after ambiguous timeout/network/lost responses, including a late commit beyond 10 seconds. Do not immediately enable a second generation POST on one false readiness result. If `friends.completed` is true, proceed; otherwise retain all three answers and show explicit recovery after the checking budget. Before an explicit submit retry, fetch fresh completion status and skip the POST if already complete. Do not automatically replay generation POSTs beyond the existing bounded upstream-401 behavior. Retry a failed readiness read separately from resubmitting answers; a browser cannot guarantee cancellation of an upstream write already underway.

After a successful acknowledgment, verify fresh `friends.completed`; only then enable Done Continue and refresh/invalidate relevant mode/account UI. If readiness is still false, show checking with bounded foreground checks (at most three spaced attempts) then a visible Check again and Return to answers/original mode. Avoid indefinite spinners. A direct Done visit performs the same readiness gate and can return to the question route if incomplete. A finished Friends flow lands specifically on `/friends`; normal later logins still prefer completed Dating.

## Account landing, shell and mode state

Implement a small reusable account/mode status and activation component, shared by the existing Dating profile page and the standalone Friends page. Reuse current typography, colors, card/button primitives and logout. Avoid moving or rebuilding the entire Dating shell. Add a Friends navigation link to the existing desktop/mobile rails only when Friends completion is confirmed. On the Friends landing, show Dating navigation only when Dating is completed; otherwise show Activate/Continue Dating. The Dating profile surface offers Activate/Continue Friends or Open Friends based on fresh status. In-flight activation disables duplicate clicks; read/start failure shows retry without losing the current mode.

The `/friends` page must provide real functionality: confirmed account handle when present, Friends profile completion state, refresh status, secondary Dating activation/resume, navigation to an already completed Dating mode, and logout. State plainly that Friends conversations and discovery are not yet available on web. Do not show an invented empty friends/request list, unread counts, Explore CTA, disabled future tabs or broken routes. WEB-009/010/011 replace/extend this landing later.

Mode completion and account availability are independent. Use a small presentation resolver with explicit precedence:

| Current server state | Presentation/action |
| --- | --- |
| `status` suspended/deleted, or a definite upstream restriction rejection | Restricted/unavailable account message with logout and retry/status refresh as appropriate; suppress activation/success claims. Preserve the actual server error. No invented restriction enum or permanent retry loop. |
| `status` paused / admission `on_pause` | Visible paused state, distinguish absence/inactivity explanation when available. Keep confirmed modes and existing conversations accessible according to current endpoints; show status refresh. No nonfunctional unpause button or promise that visiting profile reactivates it. Unpause implementation is WEB-005. |
| Dating incomplete | Show the requested activation/resume control; default Dating `profileStatus: pending` must not imply generation is running. |
| Dating complete + profile pending | “Your Dating profile is being prepared”; Refresh status. Do not display a ready/waitlist success claim based only on admission/handle. |
| Dating complete + profile failed | “Your Dating profile could not be prepared”; Refresh status with honest explanation that server recovery may run. No unsupported client regeneration endpoint. Friends remains usable if completed. |
| Dating ready + pending_clearance | Explain clearance applies to matches with women; if `lookingFor` contains other genders, do not claim all matching is blocked. Do not add a manual matchmaking queue action. |
| Dating ready + waitlisted | Current eligible account has no active matches; show existing fair-match waiting state. |
| Completed Friends without completed Dating | Friends is complete regardless of default Dating pending/failed fields or Dating admission flags. Do not apply Dating clearance/waitlist messages to Friends. |

The server no longer returns `pending_admission`; remove that stale type assumption in touched mode UI. Fetch `/users/me` where account/profile presentation needs it and `/onboarding/status` for mode truth. Update Dating empty-state/status presentation to respect pending/failed/restricted states before generic empty/waitlist copy, while retaining existing active chat/list behavior. Reuse current reload paths for fresh user state; avoid a broad chat rewrite. A failing user/status read shows an actionable error instead of falling back to a fabricated empty or ready account. SSR reads stay read-only; cookie refresh remains in Proxy/Route Handlers, private API responses remain no-store and recovery stays bounded.

## Acceptance and validation

1. A fresh account reaches choice; both choices persist a start signal before the first save; interrupted-before-save login resumes the selected flow. Resolver matrix proves completed Dating, Friends-only, both complete, every partial Dating step, start-only states, both-started precedence and never-started choice.
2. Friends completes from its seven-question server catalog using exactly three distinct trimmed answers of at most 2000 characters, with no Dating prerequisites. DTO tests prove URL, JSON and subject headers. Invalid selection, blank/whitespace, duplicate catalog keys and oversize input cannot submit.
3. Generation rejection, timeout/lost response, acknowledgment with readiness false and readiness outage keep a recoverable draft/status path; a handle with `friends.completed: false` cannot enable Continue. No duplicate final submit or unbounded poll.
4. Each completed mode survives secondary activation, leave, reload and resume. Dating resumes the exact saved trait question/photo boundary. Friends completion lands on Friends even for a Dating-active user; ordinary later entry prefers Dating. Direct routes are completion-gated without a loop.
5. Pending Dating generation, failed, clearance, waitlist, paused and restricted fixtures show truthful distinct states from current fields; Friends-only never inherits Dating pending/clearance UI. Existing conversations remain subject to endpoint access. No fake Friends list/requests or future links.
6. BFF missing/wrong initiating subject rejects all scoped writes before upstream work, including after refresh/replay. Delayed catalog/start/submit/status from account A cannot change account B's draft, completion UI, cache or route. Existing trait/photo recovery and auth transition tests remain green.
7. All new private routes receive WEB-003 protection, safe SSR recovery and client invalid-session handling. Automated coverage includes valid recovery URLs, malicious/encoded/external returns and bounded repeated 401 behavior.
8. Verify the real Next client and BFF at 1440px desktop and 390px mobile against isolated local server substitutes, including failures, account changes, direct/reloaded URLs and both activation directions. Inspect screenshots, keyboard navigation, text labels, error focus/announcements, disabled controls, mobile scrolling and no horizontal overflow. Record fixture-based limits rather than claim live backend journeys.

## Alternatives, scope and rollback

Using `/matches` for Friends-only accounts was rejected because it implies Dating is enabled and mounts unrelated match/socket work. Implementing Friends list/requests now would duplicate WEB-009 and enlarge review scope; a functional account landing is the compatible intermediate. Using a global permanent native-style cache or browser storage for sensitive answers was rejected because it complicates account changes and stale completion. Nesting Friends onboarding under the existing journey avoids separate auth plumbing while leaving `/friends` independent of the Dating shell.

Non-goals: Friends list/requests/chat/Explore (WEB-009–011), full profile/settings and unpause (WEB-005), retakes/photo replacement (WEB-006), chat lifecycle/hydration fixes (WEB-007–008), events, notifications, backend/app changes, permanent browser completion caches and design-system refactors.

Keep tests/contracts and implementation in reviewable task commits, with documented failing-then-passing evidence. Rollback is a new revert commit for this task's web behavior, never reset/force push or delete user rows/answers/started flags. Server writes remain valid for native clients and a later web retry; no data cleanup is required. Revert route entry/navigation and associated guards together so no live link points to a removed protected page. Reverting WEB-004 restores the prior web's limitation for Friends-only accounts; record that consequence and retain WEB-002/003 session/trait behavior. The coordinator updates the ledger, records exact reviewed SHA/checks and opens one PR against `dev`; merging is human-controlled.
