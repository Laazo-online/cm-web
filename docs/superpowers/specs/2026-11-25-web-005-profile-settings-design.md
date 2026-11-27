# WEB-005: profile and account settings

The user authorized continuing the ordered WEB backlog in stacked PRs on 2026-11-25, with direct implementation and review. This task builds on WEB-004 PR #13 (`feat/web-004-modes-friends-onboarding`, `a3f4c8a`). Keep `docs/WEB_PARITY.md` as the sole progress ledger. No merge or deployment is authorized.

Resumed 2026-11-27 after provider-confirmed merge of PR #13 into `dev` at `3d5650d`. The existing implementation was preserved and that merged base integrated normally. WEB-005 now targets `dev` directly; functional scope and contracts are unchanged.

## Outcome and contracts

Both the Dating account page (`/matches/profile`) and Friends account destination (`/friends`) expose the same supported settings. Friends-only users retain their independent destination and do not receive Dating preference controls before Dating completion. Reuse WEB-004 account/mode presentation and navigation.

Server `9686480` is authoritative; app `6e85f06` supplies UX intent:

| Behavior | Actual contract / reference | Web behavior |
| --- | --- | --- |
| Identity | GET `/users/me`, `UserProfileView` in `packages/users/src/users.service.ts`; app `app/(tabs)/you.tsx` | Read-only system handle, gender and age. Null identity fields are shown as not set. Handle, gender and DOB are not editable; no invented email/name endpoint. |
| Preferences | PATCH `/users/me`, strict `updateMeBodySchema` in `packages/users/src/schemas/users.schema.ts`; app `useProfile.updateLookingFor/updateAgePreference` | Explicit save of lookingFor and integer age range; send only supported fields. Gender values are man/woman/non_binary. Server accepts ages 16–120; browser validates the same bounds and min <= max. Defaults for null fields are a draft, never a save until the user acts. Explain preferences affect future matching and do not end current conversations. |
| Password | POST `/auth/change-password`, `{currentPassword,newPassword}` -> `{updated:true}`; auth service and app `ChangePasswordSheet` | Current/new/confirm fields; shared existing strength validation and matching confirmation. Incorrect current password is an operation 401, not an invalid session. Service updates the hash without revoking the current session. Clear secrets after success/cancel/unmount; never persist or log them. |
| Delete | DELETE `/users/me` -> `{success:true}` without data; `UsersService.deleteMe`; app deletion confirmation | Explicit two-step inline confirmation, permanent-loss explanation and deliberate final action. Keep errors visible and retry explicit. Clear local session only after acknowledged success; ambiguous failures cannot claim deletion. No automatic network/5xx retry. |
| Unpause | POST `/users/me/unpause` -> current profile; app `PausedNotice` | Offer Activate profile for confirmed inactivity-flags pauses. Absence pauses retain distinct explanatory copy and fresh status recovery; auth login/refresh automatically clears absence pauses on the server. Refetch/update account and Dating list state after success. Never activate suspended/deleted accounts. |
| Availability | `/users/me` status, profileStatus, admissionStatus, pausedReason, waitlisted; WEB-004 accountMessage | Preserve pending/failed/clearance/waitlist/paused precedence and Friends-only independence. Failed reads show an error and recovery, not fabricated ready/empty data. Restriction suppresses settings mutations while preserving logout/status recovery. |

Photo replacement, retakes and pitch controls are WEB-006. Friends lists/chat/Explore and feedback/contact remain their backlog tasks. No backend/app changes or new dependencies are needed.

## Request and session boundaries

Extend the existing authenticated BFF to PATCH/DELETE and explicitly allow only PATCH/DELETE `users/me`, POST `users/me/unpause` and POST `auth/change-password` at the generic cm route. Existing GET paths remain unchanged. Other mutation paths return 405 without forwarding. Preserve no-store, body/query forwarding, bounded refresh, tracking release and subject checks after refresh.

Require `x-account-subject` for each new mutation. Derive it from verified account/status data. Before mutation, read current `/users/me`, verify its ID against the authenticated token and permit only active/paused accounts. Preferences also require fresh confirmed Dating completion. For unpause, a freshly active account returns its actual state without resetting the inactivity marker; a paused account proceeds, while restricted accounts never reach the write.

Password preflight can refresh a rejected access token. Once the authenticated account read succeeds, a password-operation 401 must return as `OPERATION_REJECTED` without replaying the password attempt or logging the user out. Keep raw server messages for wrong password, rate limits and outages.

Deletion is an exclusive client auth transition: abort/drain tracked requests before sending a pinned DELETE, block competing auth changes, and invalidate the server runtime's old session tracking on acknowledged success. Delete response cookies after success, including when preflight refreshed them, so deletion cannot reissue a live cookie. Client success updates auth state and routes to login. Failed/ambiguous deletion keeps explicit recovery; do not call successful logout merely because the request failed. Generation checks prevent A-account results, errors or drafts from updating B after an auth transition. Full distributed cookie ordering remains outside the existing runtime/tab guarantee.

## UI ownership and recovery

Add a focused settings component beneath AccountModes, passing the already verified account, Dating completion and a parent update callback. Keep settings drafts local to the mounted account. Serialize saves, password changes, unpause and deletion with a synchronous busy ref; disable activation and refresh while a settings mutation runs. All callbacks verify mount, subject and auth generation. Refresh/error/return actions preserve the current completed mode. Account changes dispose local drafts and secret fields.

Preferences remain visible after a failed save with the draft retained and a clear error; only acknowledged returned profile data changes confirmed presentation. A refresh is an explicit server reconciliation and resets drafts to confirmed fields. Password strength/mismatch validation happens before transport. Deletion has a clearly labeled confirmation region, focus movement to its warning, Cancel and a final destructive button; an in-flight deletion disables repeated actions. Keyboard labels, status/error announcements, focus visibility, mobile scrolling and no horizontal overflow are acceptance requirements.

On acknowledged preference/unpause updates, publish a same-tab account-update event so the mounted Dating list reloads its server account/admission state. No permanent browser cache, sensitive storage or optimistic ready claim is introduced.

## Acceptance and verification

1. Both account destinations show immutable identity and supported settings; Friends-only has no Dating preferences/photos. No unsupported identity field is sent.
2. Preferences use exact PATCH JSON, retain failed drafts and validate blank selection, fractional/out-of-range ages and reversed ranges. Successful updates use returned server truth, including changed admission state.
3. Password validation blocks weak/mismatched values; wrong-current 401 stays inline with no password replay or session logout. Success clears all password fields and retains the session.
4. Deletion requires explicit confirmation, blocks duplicates, preserves errors on definite/ambiguous failure, and clears cookies/auth/UI only after acknowledged success. Pinned subject mismatch and stale auth transitions cannot delete the new account.
5. Unpause offers a real action only for the appropriate paused state, updates account/list status after success and exposes retry on failure; restricted accounts cannot activate themselves through the web BFF.
6. All new mutation paths reject missing/wrong subject before writes and recheck after refresh. Unauthorized methods/paths never forward. DELETE success without data is accepted; malformed profile/password acknowledgments are rejected. Session no-store and existing WEB-002/003/004 regressions remain green.
7. Run focused red/green contract/ownership tests, full randomized Bun tests, route typegen, typecheck, lint, production build and diff checks. Verify desktop 1440px/mobile 390px real Next/BFF journeys with isolated fixtures, failure/retry, account switches and screenshots. Production-mode browser startup is currently execution-policy blocked; use the permitted dev fallback and document it distinctly from production compilation.

Rollback is a new revert of this task's settings UI, routes and proxy mutation extensions together, retaining WEB-004's mode support. Existing server preferences/password changes/deletions remain real; rollback cannot restore deleted accounts or prior passwords. Do not mutate live accounts during QA.
