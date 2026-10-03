import Link from "next/link";
import { NAV_LINKS } from "./content";
import { PillButton } from "./PillButton";

/** Sticky top nav. Link list collapses below 720px, matching the design. */
export function Nav() {
  return (
    <nav
      className="sticky top-0 z-50 flex items-center justify-between border-b border-(--border-subtle) px-6 py-5 sm:px-[clamp(24px,5vw,72px)]"
      style={{
        background: "rgb(from var(--bg) r g b / 0.72)",
        backdropFilter: "blur(14px)",
      }}
    >
      <div className="flex items-center gap-[38px] max-[720px]:hidden">
        {NAV_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="text-[15px] font-medium text-(--paper-dim) transition-colors hover:text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {link.label}
          </Link>
        ))}
      </div>
      <PillButton href="/login">Login/Signup</PillButton>
    </nav>
  );
}
