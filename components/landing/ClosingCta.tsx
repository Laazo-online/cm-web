import { ChatFlyoutButton } from "./ChatFlyoutButton";
import { Reveal } from "./Reveal";

/** The amber closing band: final headline + one last chance to start chatting. */
export function ClosingCta() {
  return (
    <section className="bg-(--accent) px-6 py-[clamp(88px,16vh,190px)] text-center text-(--fern-900) sm:px-[clamp(24px,5vw,72px)]">
      <div className="mx-auto max-w-225">
        <Reveal
          as="h2"
          className="m-0 text-[clamp(52px,10vw,132px)] leading-[0.92] font-normal tracking-[-0.02em] text-(--fern-900)"
          style={{ fontFamily: "var(--font-display)" }}
        >
          your campus is
          <br />
          already talking.
        </Reveal>
        <Reveal
          as="p"
          delayMs={60}
          className="mx-auto my-7 max-w-[34ch] text-[clamp(18px,1.8vw,22px)] leading-[1.6] text-[rgb(from_var(--accent-text)_r_g_b_/_0.85)]"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Join the conversation. No names, no pressure — just the real ones.
        </Reveal>
        <Reveal delayMs={120} className="flex justify-center">
          <ChatFlyoutButton variant="fern" size="lg" />
        </Reveal>
      </div>
    </section>
  );
}
