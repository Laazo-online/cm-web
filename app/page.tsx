export default function Home() {
  return (
    <div className="lz-welcome relative flex min-h-screen flex-col overflow-hidden">
      <div className="lz-glow pointer-events-none absolute inset-0" />

      <div className="relative flex items-center justify-between px-8 pt-5 text-[var(--paper)]">
        <span className="text-[15px] font-semibold tracking-[0.02em]">
          9:41
        </span>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center px-10 pb-10 text-center">
        <div className="flex-1" />

        <h1
          className="text-[clamp(64px,18vw,96px)] leading-[0.9] tracking-[-0.02em] text-[var(--paper)] lz-wordmark"
          style={{ fontFamily: "var(--font-display)" }}
        >
          laazo
          <span className="lz-dot">.</span>
        </h1>

        <p
          className="lz-tagline mt-[22px] text-[24px] italic leading-[1.3] text-[var(--paper-dim)]"
          style={{ fontFamily: "var(--font-display)" }}
        >
          anonymous, until it matters.
        </p>

        <div className="flex-1" />

        <div className="lz-cta w-full max-w-[390px]">
          <button
            type="button"
            className="lz-begin-btn h-[54px] w-full cursor-pointer rounded-[14px] border-none text-[17px] font-semibold tracking-[0.01em]"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Begin
          </button>
          <div
            className="mt-5 text-center text-[11px] uppercase tracking-[0.16em] text-[var(--smoke)]"
            style={{ fontFamily: "var(--font-lz-mono)" }}
          >
            by invitation &middot; verified students
          </div>
        </div>
      </div>
    </div>
  );
}
