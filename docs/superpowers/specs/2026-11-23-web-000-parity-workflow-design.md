# WEB-000: parity workflow design

Date: 2026-11-23. Author: Terra (`gpt-6.1-terra`). Independent Sol spec/parity and correctness/security/tests reviews completed without blocking findings.

## Problem and result

Web parity work needs one durable ledger to coordinate ordered, contract-driven PRs and human review. Create `docs/WEB_PARITY.md` as that ledger, with concise entry points in AGENTS.md and README.md.

## Design

The ledger defines authority, status transitions, branch hygiene, task design and implementation plans, independent review, verification, PR evidence and user-controlled merge/deployment. It records the observed baseline and ordered tasks WEB-001 through WEB-015, linking each to server and app starting points. Each feature design must verify exact endpoints and app behavior, map acceptance criteria, and specify error states and focused regression and desktop/mobile checks. WEB-000 has no product endpoint or UI change; its acceptance is document consistency and reviewability.

## Acceptance and validation

The ledger names the current task and next action, identifies PR-ready work as unfinished until confirmed remote merge, requires stopping for review, and provides an evidence template. Its pointers are outside generated Next rules. Review the diff, links and task ordering; independent Sol reviews cover parity and correctness. Browser testing is not applicable to this documentation-only change. Record review findings, checks and any gaps in the ledger before PR.
