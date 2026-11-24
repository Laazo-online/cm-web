# WEB-004 implementation plan

Date: 2026-11-24. Design: [mode selection, Friends onboarding and secondary activation](../specs/2026-11-24-web-004-modes-friends-onboarding-design.md). Progress and workflow: [WEB_PARITY.md](../../WEB_PARITY.md).

Design revision 2 adds source-backed acceptance detail for long submissions, account availability and parallel nested loaders. These clarify the existing task rather than add another approval gate.

Implement on `feat/web-004-modes-friends-onboarding`, base `dev` `9df1ace1b7f7a81bb42b318eb2a684f8e7f335e1`. This is one vertical task/PR, not separate merge dependencies. Terra owns application changes; independent Sol reviews spec/parity and correctness/security/tests against the final implementation SHA. The coordinator owns the ledger and PR. The existing user authorization permits proceeding after review of this plan without another design approval or new roadmap store.

## Preparation

Confirm clean task worktree and current refs with the coordinator; preserve any unrelated edits. Read AGENTS and the design. Relevant installed Next 16.2.10 guides are `node_modules/next/dist/docs/01-app/01-getting-started/{03-layouts-and-pages,05-server-and-client-components,15-route-handlers,16-proxy}.md`; use their async request/route conventions, shared layout preservation and server/client boundaries. Planning inspected these guides; implementer reads the touched API guidance before changing code.

Reconfirm server `9686480` and app `6e85f06` sources cited in the design if refs changed. Inspect current tests and reuse Bun test/fetch mock conventions. Baseline reported by WEB-003: randomized seed 3 passes 39 tests, typecheck/build pass, lint has one existing font warning. Record actual task baseline; do not overwrite historical evidence or claim a rerun before running it.

## 1. Red: lock down routes, modes and account state

Add meaningful behavioral tests in `tests/mode-onboarding.test.mjs` (or similarly focused files) for pure public policy, not a duplicate implementation:

- Complete Dating wins normal entry even with unfinished Friends; complete Friends wins over all incomplete Dating states; both complete prefer Dating. Never-started reaches choice; start-only Dating/Friends resumes before any save; both-started selects Dating. Exercise every Dating step and null/non-null `nextTraitQuestionId`.
- Explicit Dating activation resumes its own step when Friends is complete, and returns completed Dating directly to matches; explicit Friends activation uses its own completion. Handle and profile readiness do not complete either mode.
- Account presentation differentiates restriction, pause, Dating-incomplete default pending, completed pending/failed, women-only clearance versus mixed preferences, waitlist and Friends-only. Do not assume `pending_admission` is currently returned.
- Malformed/incomplete status/catalog yields a retryable error; duplicate keys or fewer than three usable questions cannot produce a form.

Run the new tests alone and capture expected red failures before implementation. Add minimal typed status/account DTOs and pure resolvers in `lib/onboarding.ts` and a focused mode helper if separation improves readability. Extend `Me` only with actual current `/users/me` fields. Preserve existing Dating/trait/photo mapping semantics. Run focused tests green.

## 2. Red: payload, start and subject safety contracts

Extend API tests for:

- GET Friends catalog and POST start/answers URLs/methods, exact `{answers:[{questionKey,answerText}]}` JSON, trim/nonblank/2000-character validation and exactly three distinct selected catalog keys. Return status validation rejects malformed success acknowledgments.
- Both durable start actions, including failure/retry without navigation. First Dating basics entry also calls start; no DOB or Friends-only Dating fields appear in payloads.
- Missing/mismatched `x-onboarding-subject` rejects Friends catalog/start/answers and Dating start/profile-basics/open-answer paths before any upstream call, and after an upstream 401 changes/refreshed credentials. Successful same-subject calls preserve body/query and no-store behavior. Existing trait/photo path tests remain valid.
- A subject-pinned request whose cookies have become another account's cannot mutate it; status responses expose a matching subject pin without leaking tokens.

Demonstrate red, then add typed Friends/start wrappers through `sessionJson` and extend `lib/server/authenticatedProxy.ts` scoped paths. Update all affected Dating callers and tests for the required pin; acquire the pin from status, not a decoded client token or local user-provided ID. Keep one-401 refresh/replay and upstream JWT ownership intact. Run focused API/session tests green.

## 3. Implement choice, Friends flow and recoverable readiness

Extend `OnboardingProvider` journey ownership minimally: pin subject and auth generation; preserve trait queue, add Friends draft/submission ownership and secondary return information. All callbacks/navigation/results check generation and mount/request currentness; disposed/replaced journeys cannot update another account. Do not add module-global answer/cache state.

Create `/onboarding/choose-mode`, `/onboarding/friends/questions`, `/onboarding/friends/done`. Use existing accessible onboarding/card/form styles, adding mode-appropriate progress rather than displaying Dating's four-step indicator on Friends. Choice confirms start before advancing; direct first-step routes also establish start after status validation. Show actionable loading/start/catalog errors.

Picker loads current catalog, selects exactly three, answers one at a time with Back and trim/character validation. Keep draft through recoverable errors and final readiness route. Block duplicate final submission. Keep pending setup visible; after success or a lost/failed response, recheck server Friends completion before navigation. Cover the backend review's 15-second attempt plus retry against the current 10-second web upstream timeout: use a scoped budget and bounded non-mutating readiness checks for ambiguous failures too, and check fresh completion before explicit POST retry. Test late commit beyond 10 seconds and no duplicate generation POST. A failed submission with incomplete status retains answers for explicit retry. A successful submit with failed readiness read retries only status. Bound automatic readiness checks to three with visible Check again/return actions afterward. Enable Done Continue only on confirmed `friends.completed`; land on `/friends`. Premature/direct Done can recover through questions; completed direct questions routes do not start a retake. Confirm same-subject `/users/me` availability on direct setup/choice and before start/submit; restricted/unavailable/missing users get actionable state without writes, while paused access follows current contracts.

Add behavioral journey tests for deferred completion, retained answers on failure, committed-write/lost-response recovery, false readiness despite existing handle, duplicate action suppression and delayed A-account callbacks after B-account transition. Test public controller/state behavior with fake fetch/timers where useful; use the later real browser QA for React interactions rather than adding a framework or testing source text. Show red for these regressions before the corresponding ownership changes, then green.

## 4. Secondary activation and mode-aware private destinations

Add a small reusable account/mode activation surface to `/matches/profile` and standalone `/friends`. Fetch fresh onboarding and user state; show exact state, refresh and logout. Friends landing explains web conversations/discovery are pending and provides actual Dating activation/resume or completed Dating navigation. Do not call `/friend-matches`, show fake empty lists, or link Explore/chat routes that do not exist.

Before activation, refresh status and enter already-complete mode or start/resume the incomplete requested one. Persist only server start markers, keep original completed mode available, and derive safe return controls from confirmed status across all Dating steps/Friends pages and after reload. Normal dispatcher remains completed-mode-first. No arbitrary return URL parameter. Refresh mode/account snapshots after completion before exposing a new nav link; skip global permanent caches.

Update `/onboarding` dispatcher; gate `/friends` and `/matches` before unrelated match API/socket work. Share the render-scoped mode gate with nested match page data loaders: Next layouts/pages run in parallel, so a layout-only redirect cannot protect messages/pitch/reveal-status requests. Test concrete `/matches/:id` entry by fresh and Friends-only accounts makes no Dating data calls. Add completed Friends nav to both existing rails; show only confirmed mode destinations. Preserve current matches/chat shell. Update `/welcome` and affected Dating empty/profile state to distinguish generation pending/failed, clearance, waitlist, pause and restriction using actual status/user fields. Do not add WEB-005 unpause/retake functionality or promise that the profile stub can reactivate accounts. Keep already-existing conversations accessible per current endpoint behavior, and do not suppress a completed Friends mode because Dating generation failed.

Add red→green regressions for completed-mode retention, exact secondary Dating step after reload, return to original mode, final mode-specific destination, incomplete direct routes, and status-read failure instead of false ready/empty states. If any shared state is used, test user/generation isolation and stale reads arriving after completion acknowledgment.

## 5. Extend session protection with the route set

In one coherent change, extend `proxy.ts` matcher, `/api/auth/recover` safe whitelist and `lib/authLifecycle.ts` protected-path predicate for `/friends`. Nested choice/Friends onboarding are already under protected `/onboarding`; retain this coverage. SSR remains read-only, private fetch/responses no-store and recovery bounded by `__cm_retry`.

Add failing tests first for unauthenticated `/friends` entry, same-render refresh/query retention, protected client invalidation, allowed Friends recovery, rejected external/protocol-relative/encoded traversal/control/other public paths, and repeated upstream 401 terminating recovery. Reuse WEB-003 fixtures without weakening assertions. Run focused session tests green.

## 6. Verification and real Next/BFF browser QA

Run the focused new tests during each step, then `bun test --randomize --seed=3`, `bunx next typegen`, `bun run typecheck`, `bun run lint`, `bun run build`, `git diff --check`. Fix introduced failures. Record command/output and any remaining pre-existing warning. Tests that mock shared global fetch must restore it and remain order-independent.

Use real Next routes/client and BFF with isolated local cm-server substitutes and distinct test JWT subjects. Use the browser skill if available; if its connection fails, record that fact and follow the existing authorized local Chromium fallback. No production account mutations, live OTP or backend/app edits. Run each applicable journey at 1440px desktop and 390px mobile:

| QA group | Scenarios and observable evidence |
| --- | --- |
| First mode/start | Fresh choice, neither selected disabled, Dating selection persisted before basics, Friends persisted before answers, start failure/retry, close/reload before first save resumes correct choice. |
| Friends happy path | Seven catalog choices, select only three, one-at-a-time progress/Back, trimmed exact JSON, no gender/photos, delayed generation pending, fresh readiness gate, Done Continue to honest Friends account landing. |
| Friends recovery | Catalog 5xx/empty/malformed and retry; blank/whitespace/oversize; generation 5xx retains all answers; lost submit response with committed status succeeds; status failure/false remains recoverable; direct/reload Done and double-click. |
| Secondary modes | Dating complete→Friends activate/leave/reload/continue/finish; Friends complete→Dating every saved step including exact trait question and photo guard; original mode accessible throughout; both complete default Dating while explicit Friends completion lands Friends. |
| Account presentation | Pending/failed Dating generation, clearance women-only/mixed preference, waitlist, pause reasons and restricted/unavailable; Friends-only default pending does not show Dating failure/clearance; available chats still accessible. |
| Security/session | New-route expired session refresh, refresh outage, repeated API401 and invalid session; delayed A-account catalog/start/answers/readiness followed by logout/login B; 409 subject mismatch before upstream mutation; stale callbacks cannot navigate B or expose A draft. |
| Direct/navigation | Fresh/incomplete direct `/friends` or `/matches`; completed old onboarding paths; return controls after reload; desktop/mobile mode nav correct; no fake future links/list/request badges or redirect loops. |

Inspect desktop/mobile screenshots and keyboard operation, textareas/labels, focus and error announcements, disabled/loading states, long text and scroll/overflow. Record exact scenario counts/outcomes and fixture limitations honestly. Browser scenarios are recorded QA unless committed automation is actually added. No live authenticated production journey or deployment claim follows from mocks/build success.

## 7. Review, delivery and rollback

Keep planning/contracts and implementation in task commits; avoid unrelated refactors. Give fresh Sol the design, actual diff, exact implementation SHA, check and browser evidence for independent spec/parity then correctness/security/tests reviews. Resolve substantive findings through Terra, rerun affected checks, and re-review the changed final implementation SHA. The coordinator updates only the authoritative ledger and checks remote PR state before creating/updating one PR against `dev`, then stops for human review.

Use a new revert commit if rollback is required; never reset history, force push, delete mode starts, reviewed answers, pitches or user data. Revert mode navigation/route entry and matching protection together. Server state is backward compatible with native and future web clients and remains intact. Explicitly document that reverting reintroduces the pre-WEB-004 inability to serve Friends-only accounts properly. WEB-002 queue/pin/photo safeguards and WEB-003 session safety must remain intact.

Later work: WEB-005 full profile/settings/unpause; WEB-006 retakes/photos; WEB-009 Friends list/requests; WEB-010 Friends chat; WEB-011 Explore; existing chat/events/notifications tasks stay separately scoped. No additional design approval question, parallel roadmap JSON, new dependency or backend contract change is planned.
