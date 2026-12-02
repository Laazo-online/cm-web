# WEB-010 implementation plan

[Design](../specs/2026-12-02-web-010-friends-chat-design.md). [Ledger](../../WEB_PARITY.md).

1. Confirm merged WEB-009, refresh references, inspect JSON/history/native contracts and record baseline.
2. Write failing contract/adapter/read-state tests; implement Friends API normalization, socket adapter/room leases and server-identity reconciliation while retaining Dating behavior.
3. Build protected accepted-only Friends chat, pitch exchange, replies, typing, history/recovery, list links/live previews and separately scoped unread. Keep account/relationship invalidation authoritative.
4. Directly review and repair parity/correctness/security findings. Verify desktop/mobile fixture journeys and regressions; run randomized suite and required production checks.
5. Record source SHA, checks, browser evidence and gaps. Push only WEB-010 branch, open PR against `dev`, then record actual PR URL/provider checks. No agent merge/deployment.
