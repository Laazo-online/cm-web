# WEB-006: own photos, deliberate retakes and pitch state

Base: `dev` `3217237e0cf9dc07680d054f21490f8758ef6f54`, provider-confirmed WEB-005 PR #14 merge. Branch: `feat/web-006-profile-retakes`. The user requested moving forward and retains direct-work authorization without subagents. Keep WEB_PARITY.md authoritative; deliver one PR for human review, never merge or deploy.

## Contracts and scope

Server `9686480` defines behavior; app `6e85f06` supplies the You screen photo/retake UX.

| Surface | Source and contract | Web behavior |
| --- | --- | --- |
| Own photos | `users.routes.ts`, `UsersService.getMyPhotos`: GET `/users/me/photos` -> `{photos:[{position,photoUrl,expiresIn}]}` | Fetch only for confirmed completed Dating, including when visiting Friends with Dating enabled. Render genuine available positions 1–3 and honest missing/loading/error states. Signed URLs remain ephemeral; explicit refresh and bounded image-error recovery fetch new URLs. |
| Replacement | POST `/users/me/photos/:position/upload-url` -> `{s3Key,uploadUrl}`, direct JPEG PUT, PATCH `/users/me/photos/:position` `{s3Key}` -> success without data | Browser file picker plus existing 3:4 JPEG crop replaces native image-library access. Validate slot/ownership; obtain a fresh URL per explicit attempt, never confirm after upload failure or account/route change. Keep previous server image until acknowledgment, refresh photos afterward, and distinguish a failed readback from an unconfirmed write. No onboarding/photo-completion or pitch regeneration calls. |
| Dating retake | `OnboardingService.submitOpenAnswers`: POST `/onboarding/answers/open`, exactly 3 distinct catalog keys and trimmed 1–2000-character strings; completed caller -> `{onboardingStep:"completed"}` | Explicit completed-Dating retake, not a reopened onboarding step. Server saves new answers before generation; generation failure leaves the old pitch in place. Preserve current matches and allow explicit retry of the retained draft. No unsupported separate regeneration endpoint. |
| Friends retake | `submitFriendsAnswers`: POST `/onboarding/friends/answers`, same three-answer body -> `{status:"completed"}` | Explicit completed-Friends retake, mode-specific catalog and outcome. Do not run starts, Dating prerequisites, initial Done readiness polling or existing FriendsOwner confirmation. |
| Pitch state | `/onboarding/status`, `/users/me`, source service/repository | Existing completed flags are already true during retakes and cannot prove a new revision was saved. Confirm an update only from its validated POST acknowledgment. Lost/malformed responses remain unconfirmed, with no automatic POST retry and a conservative retry delay. Initial Dating pending/failed state remains server truth after a retake. There is no supported general own-pitch read/version endpoint: do not invent pitch text, a revision comparison or a regeneration action. |

Full settings remain WEB-005; chat/Friends/Explore/event behavior stays outside this task. No backend/app change, dependency or database migration is planned.

## Boundaries and ownership

Add explicit BFF intent aliases POST `/api/onboarding/retake/dating` and `/retake/friends`, mapped internally to the existing server answer endpoints. They require `x-onboarding-subject`, current available account and fresh completion of the requested mode. Ordinary completed Dating onboarding writes stay blocked. Ordinary Friends setup must not silently become a completed-mode retake; verify its incomplete status before forwarding. Require the same pin again after refresh/replay.

Extend the cm mutation allowlist only for photo slots 1–3. Own-photo reads and writes require `x-account-subject`, current available account and completed Dating. Preserve no-store, subject rechecks, bounded one-401 refresh and tracking release. Reject a confirmation key belonging to another subject before mutation. Generation requests receive a scoped 60-second upstream budget and a tracking budget covering two attempts plus preflights/refresh; ordinary reads and photo operations retain short budgets.

Keep retake drafts in the mounted page only, without persistent storage. A bounded per-auth-generation/subject/mode owner retains only pending work and outcomes across route exits, suppresses duplicate submissions and never uses old mode readiness as a new success signal. A lost response is unconfirmed; an explicit retry is delayed long enough for the bounded upstream attempt to finish. A new deliberate retake can reset a prior outcome, but cannot reset a pending operation. Full reloads/independent tabs do not have distributed idempotency; document that limit.

Add `/onboarding/retake/[mode]` within the existing protected route family. Server-gate completion and availability before rendering a client form. Fixed return destinations are `/matches/profile` or `/friends`, selected only from confirmed modes and an optional enumerated origin; arbitrary return URLs are not accepted. Hide the generic SecondaryReturn on this route and provide its own correct account return. Cancellation never rewinds mode completion. Keep account photo/settings/activation actions serialized while a photo update runs.

Photo requests and canvas/upload callbacks check mount, initiating subject and auth generation. Abort direct uploads on disposal and never confirm a newly signed-in user's slot. No old response may change another account's images or draft. Crop resources must be released on cancellation, replacement and route disposal; provide dialog semantics, focus containment/Escape, labeled zoom, keyboard position controls and actionable decode errors.

## Acceptance and verification

1. Completed Dating can read and replace each own slot using exact allocation/PUT/PATCH contracts, without touching other slots, onboarding, retakes, matches or pitch state. Friends-only performs no photo reads/writes. Empty/error/expired-image/readback states are explicit and recoverable.
2. Photo upload failure never confirms; confirmation failure retains retryable local input; missing/wrong pins, restricted/incomplete accounts, bad positions and foreign keys never mutate. Delayed allocation/upload/confirmation after logout/account switch cannot update the new account.
3. Both retakes require deliberate entry, live catalog, exactly three distinct trimmed answers, Back retention and server-confirmed mode eligibility. Direct ordinary onboarding routes do not become retakes. Completed modes and existing conversations remain available throughout.
4. A valid mode-specific POST acknowledgment confirms a retake. Generation errors retain the draft, duplicate clicks/navigation do not duplicate an active operation, and old `friends.completed`/Dating readiness cannot turn lost/malformed responses into success. No automatic regeneration POST or readiness polling. Pending, confirmed, failed and unconfirmed states appear on the account surface.
5. Existing WEB-002/003/004/005 regressions stay green. Demonstrate red/green contract/controller tests, run randomized tests/typegen/typecheck/lint/build/diff checks and verify real Next/BFF desktop 1440px/mobile 390px journeys with isolated fixtures, error recovery, keyboard interactions, screenshots and account races. Keep fixture and production-browser limitations explicit.

Rollback is a new revert of this task's UI/aliases/photo allowlist and guards together. Keep prior settings/mode/session behavior intact. Reverting web code cannot restore an earlier photo/pitch or remove orphaned storage objects after an interrupted upload; do not clean up real user data during QA. Only user merges.
