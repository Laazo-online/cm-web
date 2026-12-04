# WEB-014 implementation plan

[Design](../specs/2026-12-04-web-014-activity-recovery-design.md). [Ledger](../../WEB_PARITY.md).

1. Reconcile PR #22 merge and baseline; inspect native/server notification/activity contracts and commit design/platform scope.
2. Add failing destination/event/lifetime/visibility tests. Implement strict canonical notification targets and bounded generic in-memory updates, then visibility-aware transport ownership.
3. Add authenticated notification redirect/sign-in callback, mode-aware Updates page and eligible shell hints/navigation, with no private cache priming or permission prompt.
4. Directly review/fix security, parity and lifetime behavior; verify desktop/mobile event/navigation/auth/visibility/unread/reconnect fixtures plus affected regressions. Run required checks/document links.
5. Commit reviewed source, push branch and open PR against `dev`; record actual SHA/URL/provider checks and platform/manual gaps. Only user merges/deploys.
