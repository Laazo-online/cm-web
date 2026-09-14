# cm-web core

- Browser client for Campus Meet/Laazo: marketing site, auth/age gate, onboarding, matches, anonymous chat, reveal, profile/legal surfaces.
- Next.js App Router. `app/**` owns routes, server-side auth guards, initial server fetches, and thin route handlers; interactive UI is under `components/**` and client state/socket behavior under `hooks/**`; `lib/**` holds framework-light clients/utilities, with server-only helpers in `lib/server/**`.
- Auth/API boundary: browser talks to same-origin Next route handlers; server helpers proxy to cm-server while keeping refresh/session credentials in httpOnly cookies. Socket.IO is the deliberate exception: a short-lived access token is fetched into memory for the handshake and never persisted in browser storage.
- Matches layout keeps list/thread surfaces mounted and toggles visibility responsively so live state survives route changes.
- Important Next.js rule from `AGENTS.md`: this pinned Next version may differ from learned conventions; inspect the relevant bundled guide under `node_modules/next/dist/docs/` before changing framework-sensitive code.
- Design/change plans live under `docs/superpowers`; check current implementation because plans are historical execution records, not automatically current truth.
- Stack details: `mem:tech_stack`. Commands: `mem:suggested_commands`. Layering/style: `mem:conventions`. Completion checks: `mem:task_completion`.