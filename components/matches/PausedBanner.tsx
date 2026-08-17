export function PausedBanner() {
  return (
    <div
      className="border-b border-(--border-subtle)"
      style={{ backgroundColor: "rgba(229,104,122,0.10)" }}
    >
      <p
        className="px-4 py-3 text-[13px] leading-[19px] text-(--danger)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        Your profile has been paused. Check the profile section for more
        details.
      </p>
    </div>
  );
}
