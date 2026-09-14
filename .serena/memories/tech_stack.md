# cm-web stack

- TypeScript 5, strict; React 19.2; Next.js 16.2 App Router.
- Styling: Tailwind CSS 4 through PostCSS plus design tokens/custom properties in `app/globals.css`; Phosphor icons plus local icon components.
- Data/auth: Supabase JS only for OTP ownership flows; cm-server is the application backend.
- Realtime: socket.io-client; browser connects to `NEXT_PUBLIC_REALTIME_URL` with an in-memory short-lived token.
- Tooling: npm/package-lock present; ESLint 9 with Next config; TypeScript no-emit check; Next build.
- Import alias `@/*` maps to repository root.
- No automated test runner is configured in package.json; verification relies on lint, typecheck/build, and targeted browser checks unless a task explicitly adds testing infrastructure.