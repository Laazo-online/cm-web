import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "The Creators — Laazo",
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
      style={{ backgroundColor: "#2C332D", fontFamily: "var(--font-lz-sans)" }}
    >
      <header style={{ borderBottom: "1px solid rgba(230, 225, 211, 0.15)" }}>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight"
            style={{ color: "#E6E1D3" }}
          >
            Laazo
          </Link>
          <nav
            className="flex gap-6 text-sm font-medium"
            style={{ color: "#C6BEC0" }}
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
          style={{ color: "#C6BEC0", fontFamily: "var(--font-lz-mono)" }}
        >
          Who&rsquo;s behind it
        </p>
        <h1
          className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"
          style={{ color: "#E6E1D3" }}
        >
          The Creators
        </h1>
        <p
          className="mt-3 max-w-lg text-[15px] leading-7"
          style={{ color: "#C6BEC0" }}
        >
          Two people, one campus problem. Say hi.
        </p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {CREATORS.map((creator) => (
            <div
              key={creator.name}
              className="flex flex-col items-center rounded-2xl px-6 py-8 text-center"
              style={{
                backgroundColor: "#39423A",
                border: "1px solid rgba(230, 225, 211, 0.15)",
              }}
            >
              {/* Photo placeholder — real photo to be added later */}
              <div
                className="h-28 w-28 rounded-full"
                style={{
                  backgroundColor: "#49534A",
                  border: "1px solid rgba(230, 225, 211, 0.15)",
                }}
              />

              <h2
                className="mt-5 text-lg font-semibold tracking-tight"
                style={{ color: "#E6E1D3" }}
              >
                {creator.name}
              </h2>

              <div className="mt-4 flex items-center gap-4">
                <a
                  href={creator.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium underline underline-offset-2 hover:opacity-80"
                  style={{ color: "#D8CBAF" }}
                >
                  LinkedIn
                </a>
                <a
                  href={creator.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium underline underline-offset-2 hover:opacity-80"
                  style={{ color: "#D8CBAF" }}
                >
                  GitHub
                </a>
              </div>
            </div>
          ))}
        </div>
      </main>

      <footer style={{ borderTop: "1px solid rgba(230, 225, 211, 0.15)" }}>
        <div
          className="mx-auto max-w-3xl px-6 py-8 text-sm"
          style={{ color: "#6A6266" }}
        >
          © {new Date().getFullYear()} Laazo. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
