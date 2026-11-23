# Web functional parity ledger

This is the sole authoritative workflow and progress ledger for bringing cm-web to cm-app functional parity. Update it in each task PR. Server code and documentation define product behavior and contracts; cm-app is the UX reference. Investigate discrepancies against the current server instead of duplicating business logic or changing the server to accommodate stale web behavior. Native-only capabilities need a browser equivalent and a documented rationale, not a blind port of Expo internals. JSON is supported; do not require protobuf where the server supports JSON. Preserve privacy: do not resurrect presence or read receipts.

## State and next action

- **Current task:** WEB-001, signup date of birth — **pr_open**, awaiting user review in [PR #10](https://github.com/Laazo-online/cm-web/pull/10). Implementation, automated checks, production build, mocked desktop/mobile browser checks, and both Sol reviews are complete with no unresolved findings.
- **Next action:** user reviews PR #10. Reconcile remote PR state on resumption; after confirmed merge, update `dev`, mark WEB-001 merged and begin WEB-002 with a design and plan for the required trait-select onboarding step.
- **Baseline:** inspected `dev` at `7843d3b` (October 4); remote heads were `dev` and `feat/policy-changes`. The latest known functional milestone was the August 20 matches/chat merge, PR #8. Auth, login, reset, logout, older dating onboarding, matches, chat, replies, typing, reveal and moderation exist; profile and review are literal stubs. Friends, Explore, events and modes are missing. The landing web entry was removed and download links are `#` placeholders. These are starting observations, not a completion percentage.
- **Reference revisions:** cm-app `fix/friends-unmatch` at `6e85f06` (one commit ahead of local dev), cm-server `dev` at `9686480`. Verify future tasks against updated references.
- **Baseline verification reported:** `bun run typecheck` passed; `bun run lint` had zero errors and one font warning at `app/layout.tsx:32`; `bun test lib/flyoutPosition.test.mjs` passed five tests; `bun run build` passed after font network access. No live authenticated journey was verified.
- **Branch context:** old landing, login, onboarding, matches and `feat.policy-changes` branches were merged; `feat/policy-changes` is divergent. `feat/app-clone` was 30 commits ahead and 66 behind, and `feat/policy-changes` 31 ahead and 66 behind; their old design system, tests and policy work are not new product functionality. Do not blanket-merge them. Recheck branch state before using any of this evidence.

## Workflow

1. Fetch remote refs and query remote PR state, including open, MERGED and CLOSED PRs, before selecting a task, since `dev` may not contain pending ledger changes. Inspect the worktree, recover and check out the correct task branch, and reconcile the ledger with remote state before deciding what to resume. Resume any open task or PR before starting another. Work in backlog order. Preserve existing user edits; inspect the worktree and existing branches first. Start each task on a clean branch from an updated `dev`, keep unrelated changes out, and record base and head.
2. Before feature code, read the relevant local Next guides in `node_modules/next/dist/docs/`. Inspect current server endpoints and app behavior. Write a design in `docs/superpowers/specs/` and an implementation plan in `docs/superpowers/plans/`, using task ID and date in each filename. Map acceptance criteria to actual server endpoints and app references, including loading, empty, error and recovery states. Make routine decisions autonomously; ask only for material ambiguity.
3. Terra (`gpt-6.1-terra`) implements; Sol (`gpt-6.2-sol`) independently reviews spec and parity, then correctness, security and tests (separate reviews may use the same Sol). The parent orchestrates checks and integrates fixes through Terra and repeats review as needed. Resolve substantive findings before opening a PR. Do not silently substitute models if unavailable; record the blocker.
4. Run focused automated regression checks that exercise behavior and contracts rather than mirroring implementation. Verify affected journeys in desktop and mobile browsers, including failure and recovery states. Record exact checks, results and gaps honestly; never claim unrun CI or authenticated journeys. Use configured secrets without exposing them and dedicated authorized test accounts; do not perform destructive operations on real user data.
5. Update this ledger in the PR with evidence, design and plan links, base and head, commit, PR URL, checks, manual gaps, reviewer findings and resolution, and the exact next action. Describe the problem and result, scope, contracts, validation and gaps in the PR. Open against `dev` and stop for human review unless the user explicitly says to continue. A request to continue means continue the current task or reviews; starting the next task before merge requires an explicit user override of the sequential dependency. Deployment and merging are user-controlled. Create the PR before recording its actual URL, then update its branch. Record the reviewed implementation commit SHA and use PR metadata for the current head; do not require a bookkeeping update to contain its own final SHA. A PR ready for review is not done; mark **merged** only after confirming the remote merge. At the next task start, reconcile the ledger against remote PR state: a `pr_open` entry carried into a merged document is not evidence that the PR remains open.

Statuses: `planned`, `designing`, `implementing`, `reviewing`, `pr_open`, `merged`, `blocked`. Record the reason and exact unblocking action for `blocked`.

### Task evidence template

Use one entry per PR, updating it as evidence becomes available:

```text
WEB-NNN — status:
Design: <link>  Plan: <link>
Base / head: <branches>  Reviewed implementation commit: <SHA>  PR: <URL>
Acceptance and contract evidence: <endpoint and app references; behavior verified>
Checks: <commands/CI and outcomes>  Browser: <desktop/mobile and error states>
Gaps: <unverified work and reason>
Reviews: <spec/parity; correctness/security/tests; findings and resolutions>
Next action: <one concrete action>
```

### WEB-000 evidence

- Status: `merged` (PR #9 merged 2026-11-23 10:17:23 UTC, merge commit `deda90577af6ba56d01c3496e2af6583aa6fe6b0`). Design: [WEB-000 design](superpowers/specs/2026-11-23-web-000-parity-workflow-design.md). Plan: [WEB-000 plan](superpowers/plans/2026-11-23-web-000-parity-workflow.md). Terra authored; both Sol reviews completed.
- Base / head: `dev` / `docs/web-parity-workflow`. Reviewed implementation commit: `b3b6cf0`. PR: [#9](https://github.com/Laazo-online/cm-web/pull/9). Use remote PR metadata for the latest bookkeeping head.
- Acceptance: ledger, ordered backlog, setup design and plan, and AGENTS/README pointers implemented and merged. Checks: `git diff --check` passed; relative Markdown links in all five changed files resolve. Browser verification and product regression tests were not applicable to this documentation-only change. User review and remote merge are confirmed; the baseline product verification limits above are historical.
- Remote check observed at `9768cd0`: Vercel failed with "Cannot deploy from a private GitHub organization repository on the Hobby plan." This is a hosting account restriction; deployment remains unverified. Recheck the latest PR head on resumption and keep hosting changes outside this documentation task.
- Reviews: Sol completed separate spec/parity and correctness/security/tests passes with no blocking findings. Earlier findings about branch naming, remote PR recovery, sequential task selection, commit bookkeeping, and backlog coverage were resolved through Terra. Next action: proceed with WEB-001.

### WEB-001 evidence

- Status: `pr_open`. Design: [WEB-001 design](superpowers/specs/2026-11-23-web-001-signup-dob-design.md). Plan: [WEB-001 plan](superpowers/plans/2026-11-23-web-001-signup-dob.md).
- Base / head: `dev` at `deda90577af6ba56d01c3496e2af6583aa6fe6b0` / `fix/web-001-signup-dob`. Reviewed implementation commit: `b16f5d8`. PR: [#10](https://github.com/Laazo-online/cm-web/pull/10). Use remote PR metadata for the latest bookkeeping head.
- Implementation: confirmed DOB now travels from wizard state through password submission and the auth provider to `/auth/signup/complete`; missing and impossible dates fail before upstream calls, while valid underage dates still reach server age enforcement. Profile basics submits only gender, lookingFor and age limits. The storage handoff, DOB re-entry, unsupported mismatch-block route/wrapper and unused standalone restricted page were removed. Inline signup restriction is retained, with visible retry on age-block errors. No server or app files changed.
- Automated checks: `bun test` passed 17 tests across signup route, profile basics and existing flyout coverage; `bunx next typegen`, `bun run typecheck` and `bun run build` passed. `bun run lint` passed with the existing single font warning in `app/layout.tsx`.
- Browser verification: eight scenario groups passed at 1440px desktop and 390px mobile using the real Next client and BFF with isolated local cm-server and Supabase substitutes. Checked adult DOB payload and successful cookies; invalid OTP recovery; signup expiry without cookies followed by retry; profile after reload with no DOB storage; profile-save error/retry and exact four-field body; visible underage failure/retry to restriction with no signup completion; stale DOB storage ignored; login error and password-reset OTP routing without DOB. Mobile password and profile screenshots were visually checked. Built-in browser connection failed before opening a page; standalone local Chromium was used instead.
- Gaps: no real account creation, live OTP delivery, production underage block, or final password-reset mutation was performed. Complete photo onboarding awaits WEB-002; session-expiry work remains WEB-003. The eight browser groups are recorded QA, not a committed browser test suite. Remote CI and deployment must be checked on the PR.
- Reviews: Sol completed independent spec/parity and correctness/security/tests passes with no unresolved findings. Terra resolved calendar-validation and visible underage retry clarifications before implementation; review follow-ups corrected fetch/environment cleanup and restored the original cookie module from a snapshot. Final independent `bun test` passed 17 tests and `git diff --check` passed; task document links resolve. Next action: user reviews PR #10, then confirm remote merge before selecting WEB-002.
- Remote check at `b16f5d8`: Vercel failed with "Cannot deploy from a private GitHub organization repository on the Hobby plan." The local production build passed; remote deployment remains unverified because of the hosting account restriction. Recheck the latest PR head on resumption.

## Ordered backlog

Each item is `planned` until its evidence entry says otherwise. A task is accepted only when its design maps the listed behavior to current server routes and app screens, tests meaningful regressions and failure states, and records desktop/mobile verification and any gaps. Split a task into focused PRs if needed while keeping its dependencies and evidence explicit.

| ID | Deliverable and acceptance focus | Contract and UX starting points |
| --- | --- | --- |
| WEB-001 | Fix signup to send required date of birth; remove obsolete DOB handoff/re-entry and the web-only mismatch-block route. Preserve OTP, create-password and reset flows, expired/invalid verification and underage/restricted gating; verify validation, errors and existing-user paths. | Server auth signup and onboarding schemas; web `app/api/auth/signup-complete/route.ts`, `app/api/users/me/dob-mismatch-block/route.ts`; app auth/onboarding. |
| WEB-002 | Implement dating trait-select onboarding with exact-question resume, campus response shares and server prerequisites before photos; preserve existing-user compatibility. | Server onboarding routes/schema and questions; app `app/(auth)/onboarding/trait-questions.tsx`. |
| WEB-003 | Repair session refresh for `/matches` and BFF expiry and concurrent requests, including cookie mutation behavior and targeted regressions. | Web proxy and `app/api/cm/[...path]/route.ts`; server auth/session contracts; app session recovery. |
| WEB-004 | Add mode selection, Friends onboarding and secondary activation, with correct return routing, mode resume and pending, failed, waitlist, restricted and pause states. | Server onboarding and user/mode routes; app Friends onboarding and mode navigation. |
| WEB-005 | Implement profile and settings: identity, preferences, password, account deletion and unpause, including pending/failed/waitlist/pause states. | Current server user/profile/account routes; app profile and settings; web `app/matches/profile/page.tsx`. |
| WEB-006 | Support own photo replacement and dating/Friends retakes and pitch state; depends on mode support. | Server profile, onboarding and photo contracts; app photo and retake flows. |
| WEB-007 | Harden dating chat: reconnect, history, typing and unread recovery. | Server realtime and matches routes; app chat and matches; web `app/matches/[matchId]/page.tsx`. |
| WEB-008 | Complete reveal recovery and moderation parity, including reasons/details, inactive unmatch, timeouts and scoped errors. | Server reveal/moderation and realtime handlers; app chat and moderation flows. |
| WEB-009 | Add Friends requests, list, lifecycle actions, expiry, races, conflicts and moderation. | Server friend request and friend-matches routes; app `app/(tabs)/friends.tsx`. |
| WEB-010 | Add Friends chat, replies, typing, reconnect and unread via supported HTTP/socket JSON contracts. | Server friend realtime handlers and routes; app `app/chat/friend/[id].tsx` and `lib/friendMessageWire.ts`. |
| WEB-011 | Add Explore cards, pagination, rotation, open-card state, status, requests and reporting; depends on Friends. | Server Explore and friend request routes; app Explore screens. |
| WEB-012 | Add weekly event current state, questions, participation, lifecycle states and results only as supported by actual contracts. Verify endpoints and outcomes before design. | Server `apps/api/src/routes/event-week.routes.ts`; app `app/weekly-event/` and `lib/eventWeek.ts`. |
| WEB-013 | Add feedback/contact and navigation, restore an accessible web entry, and use real download URLs only when known. Close the `/matches/review` stub by replacing, routing or removing it according to current app feedback behavior. | Inspect the actual feedback/contact mechanism, including the email composer in app `app/(tabs)/you.tsx`; web `app/page.tsx`. |
| WEB-014 | Investigate supported notification and activity recovery contracts; implement a suitable browser equivalent and document platform differences. Verify supported notification click/deep-link routing to Dating and Friends chats, Friends and Explore in cold, warm and auth-pending sessions, plus denied permission, unread and reconnect recovery. | Server notification/activity contracts; app notification and recovery flows. |
| WEB-015 | Complete end-to-end parity QA, accessibility, responsive and security regression, and close documentation gaps with recorded evidence. | All current server contracts and app journeys; prior task evidence. |

For each task, inspect the current implementation and locate precise endpoints and screens in its design; the starting points above are not a substitute for contract verification. Record any justified scope change or dependency in the ledger before implementation.
