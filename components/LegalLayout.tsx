import Link from "next/link";
import { ReactNode } from "react";

interface Props {
  title: string;
  effectiveDate: string;
  children: ReactNode;
}

export function LegalLayout({ title, effectiveDate, children }: Props) {
  return (
    <div className="flex min-h-full flex-col bg-(--bg) text-(--text)">
      <header className="border-b border-(--border-subtle)">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-(--text)"
          >
            Laazo
          </Link>
          <nav className="flex gap-6 text-sm font-medium text-(--text-muted)">
            <Link
              href="/terms"
              className="hover:text-(--text)"
            >
              Terms
            </Link>
            <Link
              href="/privacy"
              className="hover:text-(--text)"
            >
              Privacy
            </Link>
            <Link
              href="/delete-account"
              className="hover:text-(--text)"
            >
              Delete Account
            </Link>
          </nav>
        </div>
        <div className="h-[3px] w-full bg-(--accent)" />
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12 sm:py-16">
        <h1 className="text-3xl font-semibold tracking-tight text-(--text) sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-(--text-faint)">
          Effective {effectiveDate}
        </p>

        <div
          className="
            prose-legal mt-10 space-y-10 text-[15px] leading-7 text-(--text-muted)
            [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-(--text)
            [&_h2]:mb-3
            [&_h3]:text-base [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-(--text)
            [&_h3]:mt-6 [&_h3]:mb-1
            [&_p]:mt-3
            [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5
            [&_ol]:mt-3 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5
            [&_a]:font-medium [&_a]:text-(--focus) [&_a]:underline [&_a]:underline-offset-2
            [&_strong]:font-semibold [&_strong]:text-(--text)
          "
        >
          {children}
        </div>
      </main>

      <footer className="border-t border-(--border-subtle)">
        <div className="mx-auto max-w-3xl px-6 py-8 text-sm text-(--text-faint)">
          © {new Date().getFullYear()} Laazo. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
