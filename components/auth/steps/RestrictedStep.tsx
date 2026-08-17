const SUPPORT_EMAIL = "info@laazo.online";

export function RestrictedStep() {
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <p
        className="text-[15px] leading-normal text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        You won&rsquo;t be able to sign up. Laazo is for university students 18
        and older only.
      </p>
      <a
        href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Age restriction - Laazo")}`}
        className="text-[14px] font-medium text-(--sand-400) hover:text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        Think this was a mistake? Contact support
      </a>
    </div>
  );
}
