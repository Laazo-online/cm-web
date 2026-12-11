import { ChatFlyoutButton } from "./ChatFlyoutButton";
import { PhonePreview } from "./PhonePreview";
import { Wordmark } from "./Wordmark";

/** The above-the-fold manifesto: headline copy on the left, phone mock + download CTA on the right. */
export function Hero() {
  return (
    <header className="relative mx-auto max-w-7xl px-6 pt-[clamp(32px,6vh,80px)] pb-[clamp(48px,8vh,96px)] sm:px-[clamp(24px,5vw,72px)]">

      <div className="grid gap-[clamp(48px,6vw,88px)] lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,1fr)] lg:items-center">
        <div className="@container relative z-10 min-w-0">
          <Wordmark
            animated
            dotDelayMs={560}
            className="lz-anim-rise mb-[clamp(12px,2vh,24px)] block text-[clamp(60px,9vw,148px)] leading-[0.9] tracking-[-0.02em] text-(--sand-300)"
          />

          <h1
            className="lz-anim-rise m-0 whitespace-nowrap text-[min(8cqi,42px)] leading-[1.3] font-normal italic text-(--sand-300)"
            style={{ fontFamily: "var(--font-display)", animationDelay: "120ms" }}
          >
            anonymous, until it matters
          </h1>

          <p
            className="lz-anim-rise mt-3 max-w-[32ch] text-[clamp(18px,2vw,24px)] leading-snug font-normal text-(--paper-dim)"
            style={{
              fontFamily: "var(--font-lz-sans)",
              animationDelay: "420ms",
            }}
          >
            Meet your campus crush. Or your next chai buddy.
          </p>
          <div id="download" className="mt-6">
            <ChatFlyoutButton variant="sand" size="md" />
          </div>
        </div>

        <div
          className="lz-anim-rise flex min-w-0 justify-center"
          style={{ animationDelay: "640ms" }}
        >

          <PhonePreview />
        </div>
      </div>
    </header>
  );
}
