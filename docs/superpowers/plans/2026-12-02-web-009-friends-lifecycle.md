# WEB-009 implementation plan

[Design](../specs/2026-12-02-web-009-friends-lifecycle-design.md). [Ledger](../../WEB_PARITY.md). Base `b133366`, branch `feat/web-009-friends-lifecycle`.

1. Reconcile merged WEB-008 and current server/native references; record scope/dependencies and baseline.
2. Add failing DTO/client/proxy/controller behavioral tests. Implement exact Friends method/subject/availability/completion/body contracts and safe conflict details; verify green without changing other mutation guards.
3. Implement the lifecycle-owned board controller, eligible Friends transport ownership, expiry and event invalidation. Build protected Friends home/account routing, request/friendship cards, details and deliberate lifecycle dialogs with truthful outcome/retry state.
4. Verify desktop/mobile HTTP/socket fixture journeys, error/race/account/expiry cases, keyboard/focus/scroll and screenshots. Run focused/full tests and required production checks; directly review/fix final source.
5. Push only the task branch, open a PR against `dev`, update the ledger with actual URL, reviewed source SHA, evidence and limits. No agent merge/deployment.
