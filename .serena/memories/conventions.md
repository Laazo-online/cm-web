# cm-web conventions

- Layering: `app/**` route composition/SSR/auth/initial fetch → `components/**` presentation → `hooks/**` state and socket wiring → `lib/**` clients and pure utilities. Avoid data fetching and socket ownership in presentational components.
- Server Components are the default. Add `"use client"` only for hooks, state, browser APIs, or interactive boundaries; keep credentials and initial authenticated fetches server-side.
- Keep refresh/session tokens in secure httpOnly cookies. Never write access/refresh tokens to localStorage/sessionStorage. Socket access tokens are short-lived and memory-only.
- Use `@/...` imports. Export named reusable components/hooks/utilities; route pages use default exports.
- Styling follows existing Tailwind utilities and CSS variables. Preserve the solid-fill, restrained-accent, no-gradient visual system and reduced-motion/accessibility behavior.
- Reuse established primitives/components before adding parallel versions. Keep responsive matches panes mounted when state continuity matters.
- Client hooks must clean up socket listeners/effects and avoid duplicate handlers across reconnects/renders.
- Do not introduce a test framework incidentally; the repository currently has no test script.