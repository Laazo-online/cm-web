import Link from "next/link";
import { FOOTER_LINKS } from "./content";
import { Wordmark } from "./Wordmark";

export function Footer() {
  return (
    <footer className="border-t border-(--border-subtle) bg-(--fern-900) px-6 py-[clamp(48px,7vh,80px)] sm:px-[clamp(24px,5vw,72px)]">
      <div className="mx-auto flex max-w-300 flex-wrap items-center justify-between gap-7">
        <Wordmark className="text-[34px] leading-none text-(--sand-300)" />
        <div className="flex flex-wrap gap-7">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-[14px] font-medium text-(--paper-dim) transition-colors hover:text-(--sand-300)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
      <p
        className="mx-auto mt-9 max-w-300 border-t border-(--border-subtle) pt-6 text-[12px] tracking-[0.06em] text-(--smoke-dim)"
        style={{ fontFamily: "var(--font-lz-mono)" }}
      >
        © {new Date().getFullYear()} laazo · anonymous, until it matters ·
        invite-only for verified students
      </p>
    </footer>
  );
}
