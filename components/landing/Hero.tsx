import { ChatFlyoutButton } from "./ChatFlyoutButton";
import { Eyebrow } from "./Eyebrow";
import { PeriodDot } from "./PeriodDot";
import { PhonePreview } from "./PhonePreview";
import { Wordmark } from "./Wordmark";

/** The above-the-fold manifesto: headline copy on the left, phone mock + download CTA on the right. */
export function Hero() {
  return (
    <header className="relative mx-auto max-w-7xl px-6 py-[clamp(56px,9vh,120px)] pb-[clamp(64px,10vh,120px)] sm:px-[clamp(24px,5vw,72px)]">
      <div className="flex flex-wrap items-start gap-[clamp(40px,6vw,88px)]">
        <div className="min-w-0 flex-1 basis-115">
          <Wordmark
            animated
            dotDelayMs={560}
            className="lz-anim-rise mb-[clamp(12px,2vh,24px)] block text-[clamp(60px,9vw,148px)] leading-[0.9] tracking-[-0.02em] text-(--sand-300)"
          />

          <h1
            className="m-0 text-[clamp(60px,9vw,148px)] leading-[0.9] font-normal tracking-[-0.02em] text-(--sand-300)"
            style={{ fontFamily: "var(--font-display)" }}
          >
            <span
              className="lz-anim-rise block"
              style={{ animationDelay: "120ms" }}
            >
              be raw
              <PeriodDot animated delayMs={700} />
            </span>
            <span
              className="lz-anim-rise block"
              style={{ animationDelay: "260ms" }}
            >
              be real
              <PeriodDot animated delayMs={900} />
            </span>
          </h1>

          <p
            className="lz-anim-rise mt-[clamp(28px,4vh,40px)] max-w-[24ch] text-[clamp(21px,2.2vw,30px)] leading-[1.35] text-(--paper-dim) italic"
            style={{
              fontFamily: "var(--font-lz-heading)",
              animationDelay: "420ms",
            }}
          >
            Connect with people from your college — no profiles, no performance,
            no pretence.
          </p>

          <Eyebrow
            className="lz-anim-fade mt-6 block text-[12px] tracking-[0.16em] text-(--smoke)"
            style={{ animationDelay: "560ms" }}
          >
            no swiping. ever.
          </Eyebrow>
        </div>

        <div
          id="download"
          className="lz-anim-rise mt-[clamp(4px,1.2vw,16px)] flex flex-1 basis-[320px] flex-col items-center gap-7"
          style={{ animationDelay: "640ms" }}
        >
          <PhonePreview />
          <div className="flex flex-col items-center gap-3">
            <ChatFlyoutButton variant="sand" size="md" />
            <Eyebrow className="block text-[12px] tracking-[0.16em] text-(--smoke)">
              on iOS &amp; Android
            </Eyebrow>
          </div>
        </div>
      </div>
    </header>
  );
}
