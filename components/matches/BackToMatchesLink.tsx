import Link from "next/link";
import { IconChevronLeft } from "@/components/icons";

export function BackToMatchesLink() {
  return (
    <Link
      href="/matches"
      aria-label="Back to matches"
      className="flex h-10 w-10 flex-none items-center justify-center rounded-full text-(--sand-300) lg:hidden"
    >
      <IconChevronLeft size={20} />
    </Link>
  );
}
