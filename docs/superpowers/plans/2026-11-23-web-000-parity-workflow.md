# WEB-000: parity workflow implementation plan

Date: 2026-11-23. Author: Terra (`gpt-6.1-terra`). Independent Sol spec/parity and correctness/security/tests reviews completed without blocking findings.

1. Inspect repository instructions, current docs, server and app reference paths, and worktree state.
2. Write the design and this plan; create the single parity ledger with baseline, ordered acceptance-focused backlog, process, evidence and next action.
3. Add concise pointers to the ledger in AGENTS.md outside generated rules and in README.md.
4. Review the diff and local links. Have Sol independently review spec/parity and correctness/security/tests; resolve substantive findings and record them with check results and gaps.
5. Fetch remote refs, inspect open and MERGED/CLOSED PRs, reconcile state and recover the correct branch. Commit and open a PR against updated `dev`, recording the reviewed implementation SHA, PR metadata, actual URL and next action. Stop for human review; mark merged only after remote merge confirmation. Start the next task only after merge unless the user explicitly overrides that dependency.
