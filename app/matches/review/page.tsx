import { BackToMatchesLink } from "@/components/matches/BackToMatchesLink";

export default function ReviewPage() {
  return (
    <div className="flex h-full w-full flex-col">
      <BackToMatchesLink />
      <div className="flex flex-1 items-center justify-center p-8 text-center">
        <p
          className="text-sm text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Feedback is coming soon.
        </p>
      </div>
    </div>
  );
}
