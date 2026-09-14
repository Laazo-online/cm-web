# cm-web task completion

From `cm-web/`:

1. `npm run lint`
2. `npm run typecheck`
3. `npm run build` for routing, Server/Client boundary, configuration, or production behavior changes.
4. Perform focused browser checks at port 3030 for affected flows; auth/onboarding/chat checks may require cm-server and realtime processes plus valid environment variables.
5. Review `git status --short` and diff; preserve unrelated user changes.

Also verify Server vs Client Component boundaries, cookie/token handling, responsive desktop/mobile behavior, keyboard/focus semantics, reduced motion, socket listener cleanup/reconnect behavior, and backend error states. No automated test suite is presently configured; state that accurately in handoff.