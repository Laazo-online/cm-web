export function EmptyState({
  paused,
  pendingClearance,
  waitlisted,
}: {
  paused: boolean;
  pendingClearance: boolean;
  waitlisted: boolean;
}) {
  const heading = paused
    ? "Matching is on hold."
    : pendingClearance
      ? "You’re on the waiting list."
      : waitlisted
        ? "You’re in line."
        : "Nothing yet - good.";

  const body = paused
    ? "Reactivate your profile from the profile section to start matching again."
    : pendingClearance
      ? "Invite more of your friends from your university to make the process faster."
      : waitlisted
        ? "Matches are handed out fairly, a few at a time. Yours is on its way - we’ll nudge you the moment it lands."
        : "We match slowly and on purpose. When someone appears here, they were picked for you - not for everyone.";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <p
        className="text-2xl text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        {heading}
      </p>
      <p
        className="max-w-sm text-base text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {body}
      </p>
    </div>
  );
}
