# WEB-015 integration parity QA plan

1. Reconcile the ledger against remote dev and pull request refs. Confirm the current server and app reference revisions.
2. Validate reproducible dependencies, run the randomized regression suite, generate route types, and run typecheck, lint and the production build.
3. Check the production build in Chromium when the execution environment allows it. Use a loopback webpack development server as the fallback. Exercise shared auth, route guards, account and feature navigation, failure/recovery cases, responsive layout and accessibility with local fixtures.
4. Repair verified in-scope regressions and repeat the affected browser and automated checks. Record actual coverage, unresolved live service checks and deployment status in the parity ledger.
