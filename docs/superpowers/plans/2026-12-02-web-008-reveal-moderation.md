# WEB-008 implementation plan

[Design](../specs/2026-12-02-web-008-reveal-moderation-design.md). [Ledger](../../WEB_PARITY.md). Base `5bd868b`, branch `feat/web-008-reveal-moderation`.

1. Reconcile PR #16 merge and capture server/native contracts and passing baseline. Record WEB-008 here without a second workflow store.
2. Add failing controller/payload/DTO and chat-error-boundary tests, then implement a lifecycle-owned action controller with bounded consent verification, status/photo recovery, one mutation flight and explicit moderation retry verification.
3. Connect the controller through a generation-owned hook; move action ownership out of the temporary menu, implement accessible reveal and moderation dialogs and retain drafts. Present generic ended state and isolate SSR reveal outages from chat loading.
4. Run focused/full checks and real desktop/mobile fixture journeys, inspect screenshots and directly review source against current contracts. Repair substantive findings and rerun affected checks.
5. Push only the task branch and open one PR against `dev`. Update the ledger with actual URL, reviewed source SHA, exact tests/browser/build/check evidence and gaps. No merge/deployment.
