import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";

export default function ProfilePage() {
  return (
    <div className="flex h-full w-full flex-col">
      <BackToMatchesLink />
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <p
          className="text-sm text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Your profile is coming soon.
        </p>
      </div>
    </div>
  );
}
