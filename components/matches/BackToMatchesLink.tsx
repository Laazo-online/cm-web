import { ReturnLink } from "@/components/ReturnLink";
import { IconChevronLeft } from "@/components/icons";

export function BackToMatchesLink({
  href = "/matches",
}: {
  href?: "/matches" | "/weekly-event";
}) {
  return (
    <ReturnLink
      href={href}
      aria-label={
        href === "/weekly-event" ? "Back to Event" : "Back to matches"
      }
      className={`flex h-10 w-10 flex-none items-center justify-center rounded-full text-(--sand-300) ${href === "/matches" ? "lg:hidden" : ""}`}
    >
      <IconChevronLeft size={20} />
    </ReturnLink>
  );
}
