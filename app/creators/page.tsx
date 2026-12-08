import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "The Creators | Laazo",
  description: "The people building Laazo.",
};

const CREATORS = [
  {
    name: "Harshmeet Bath",
    linkedin: "https://www.linkedin.com/in/harshmeetbath/",
    github: "https://github.com/sad-gpt",
  },
  {
    name: "Sajal Chandra",
    linkedin: "https://www.linkedin.com/in/saj-chan/",
    github: "https://github.com/sajal-chan",
  },
];

export default function CreatorsPage() {
  return (
    <div
      className="flex min-h-full flex-col"
      style={{ backgroundColor: "var(--bg)", fontFamily: "var(--font-lz-sans)" }}
    >
      <header style={{ borderBottom: "1px solid var(--border-subtle)" }}>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight"
            style={{ color: "var(--text)" }}
          >
            Laazo
          </Link>
          <nav
            className="flex gap-6 text-sm font-medium"
            style={{ color: "var(--text-muted)" }}
          >
            <Link href="/terms" className="hover:opacity-80">
              Terms
            </Link>
            <Link href="/privacy" className="hover:opacity-80">
              Privacy
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12 sm:py-16">
        <p
          className="text-xs font-semibold uppercase tracking-[0.2em]"
          style={{ color: "var(--text-muted)", fontFamily: "var(--font-lz-mono)" }}
        >
          Who&rsquo;s behind it
        </p>
        <h1
          className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"
          style={{ color: "var(--text)" }}
        >
          The Creators
        </h1>
        <p
          className="mt-3 max-w-lg text-[15px] leading-7"
          style={{ color: "var(--text-muted)" }}
        >
          Two people, one campus problem. Say hi.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {CREATORS.map((creator) => (
            <div
              key={creator.name}
              className="flex flex-col items-center rounded-2xl px-6 py-8 text-center"
              style={{
                backgroundColor: "var(--surface)",
                border: "1px solid var(--border-subtle)",
              }}
            >
              {/* Photo placeholder — real photo to be added later */}
              <div
                className="h-28 w-28 rounded-full"
                style={{
                  backgroundColor: "var(--surface-muted)",
                  border: "1px solid var(--border-subtle)",
                }}
              />

              <h2
                className="mt-5 text-lg font-semibold tracking-tight"
                style={{ color: "var(--text)" }}
              >
                {creator.name}
              </h2>

              <div className="mt-4 flex items-center gap-4">
                <a
                  href={creator.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium underline underline-offset-2 hover:opacity-80"
                  style={{ color: "var(--accent)" }}
                >
                  LinkedIn
                </a>
                <a
                  href={creator.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium underline underline-offset-2 hover:opacity-80"
                  style={{ color: "var(--accent)" }}
                >
                  GitHub
                </a>
              </div>
            </div>
          ))}
        </div>
      </main>

      <footer style={{ borderTop: "1px solid var(--border-subtle)" }}>
        <div
          className="mx-auto max-w-3xl px-6 py-8 text-sm"
          style={{ color: "var(--text-faint)" }}
        >
          © {new Date().getFullYear()} Laazo. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
