import type { Metadata } from "next";
import Link from "next/link";
import { ContactComposer } from "@/components/contact/ContactComposer";
export const metadata: Metadata = {
  title: "Feedback & support | laazo.",
  description: "Share feedback or contact Laazo support by email.",
};
export default function ContactPage() {
  return (
    <div className="min-h-dvh bg-(--fern-900) text-(--paper-dim)">
      <header className="border-b border-(--border-subtle) p-5">
        <nav
          aria-label="Contact navigation"
          className="mx-auto flex max-w-3xl flex-wrap gap-5"
        >
          <Link className="underline" href="/">
            Home
          </Link>
          <Link className="underline" href="/onboarding" prefetch={false}>
            Open web app
          </Link>
          <Link className="underline" href="/privacy">
            Privacy policy
          </Link>
          <Link className="underline" href="/terms">
            Terms
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10 [overflow-wrap:anywhere] sm:px-8">
        <h1
          className="text-4xl text-(--sand-300)"
          style={{ fontFamily: "var(--font-display)" }}
        >
          Feedback &amp; support
        </h1>
        <p>
          Tell us what could be better, ask for Dating profile help, or share an
          issue or complaint.
        </p>
        <ContactComposer />
      </main>
    </div>
  );
}
