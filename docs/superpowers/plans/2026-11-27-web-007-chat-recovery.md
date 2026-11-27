# WEB-007 implementation plan

[Design](../specs/2026-11-27-web-007-chat-recovery-design.md). [Ledger](../../WEB_PARITY.md). Base `5032f57`, branch `feat/web-007-chat-recovery`. Direct execution under existing authorization.

1. Reconcile merged WEB-006 and record current contracts/baseline. Add behavioral controller/read/time regressions and demonstrate red.
2. Implement validated message merging and a lifecycle-owned controller for join/catch-up/history, exact acknowledgments, stable explicit send retries, scoped errors and bounded typing. Adapt the hook without adding socket ownership outside the Dating shell.
3. Add truthful connection/history/send recovery, safe composer/reply/IME handling, explicit older history with anchored scroll, observed-message seen state and hydration-safe browser-local time presentation.
4. Harden matches refresh pagination, lifecycle/currentness, queued refresh, preview monotonicity and local unread synchronization/recovery. Preserve settings/account refresh behavior.
5. Run focused/full checks and desktop/mobile browser fixtures, inspect screenshots and directly review final diff against server/native contracts. Fix substantive failures and recheck affected paths.
6. Commit/push task branch, open one PR against `dev`, record actual PR/reviewed SHA/checks/limits in the ledger. No merge/deployment.
