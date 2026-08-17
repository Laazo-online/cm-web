import Link from "next/link";

export function BackToMatchesLink() {
  return (
    <Link
      href="/matches"
      className="inline-flex flex-none items-center gap-1 px-3 py-3 text-sm text-(--sand-300) lg:hidden"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      &lsaquo; Matches
    </Link>
  );
}
