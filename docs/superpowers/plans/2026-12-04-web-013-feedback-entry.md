# WEB-013 implementation plan

[Design](../specs/2026-12-04-web-013-feedback-entry-design.md). [Ledger](../../WEB_PARITY.md).

1. Confirm PR #21 merge, inspect refreshed native/server/web contracts and run baseline; reconcile ledger and commit design/plan.
2. Add failing mailto contract tests. Implement fixed contact topics, safe encoded draft construction and public retained-draft composer with honest mail-handler/clipboard fallbacks.
3. Replace legacy Review stub; connect Dating/Friends/Explore/account/weekly navigation. Restore direct landing web entry, real Contact footer and honest absent-store state.
4. Direct spec/security/accessibility review, desktop/mobile fixture QA and relevant navigation regressions; run randomized tests, typegen/typecheck/lint/build/diff and doc links.
5. Commit/push reviewed implementation, open PR against `dev`, record actual URL/SHA/checks/limitations and leave merge/deployment to user.
