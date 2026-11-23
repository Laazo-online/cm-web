# cm-web

Web parity workflow and progress: [docs/WEB_PARITY.md](docs/WEB_PARITY.md).

laazo website

## Colors

The central web palette lives in `app/globals.css`, in the `:root` block.
It matches the single dark theme in `cm-app/constants/theme.ts` and the native
background in `cm-app/constants/palette.json`: blue clay surfaces, ivory text,
and amber primary actions. It stays dark regardless of OS color preference.

Use semantic CSS variables (`--bg`, `--surface`, `--text`, `--text-muted`,
`--accent`, `--accent-text`, `--focus`, `--danger`) in components. Existing
fern/sand and paper/smoke variables are aliases to the same palette. For
translucent colors, derive channels with `rgb(from var(--bg) r g b / 0.72)`
instead of hardcoding RGB values. Use `--accent-text` on amber backgrounds.

These repositories build independently; the web palette is not imported from
the app. When the app's theme changes, update this central block to match.

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
