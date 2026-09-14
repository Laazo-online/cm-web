# cm-web commands (PowerShell, from cm-web/)

- Install: `npm install` (or `npm ci` for lockfile-exact clean installs)
- Dev server on port 3030: `npm run dev`
- Production build: `npm run build`
- Production server on port 3030: `npm run start`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Search: `rg <pattern> app components hooks lib`; files: `rg --files`
- Git status from parent workspace: `git -C cm-web status --short`.
- Before framework-sensitive Next changes, search `node_modules/next/dist/docs/` for the relevant API/convention.