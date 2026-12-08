import { Eyebrow } from "./Eyebrow";
import { Reveal } from "./Reveal";

/** The "why laazo" pull-quote between the hero and the numbered value sections. */
export function Manifesto() {
  return (
    <section className="border-t border-(--border-subtle) bg-(--fern-900) px-6 py-[clamp(80px,14vh,180px)] sm:px-[clamp(24px,5vw,72px)]">
      <div className="mx-auto max-w-[1000px]">
        <Reveal>
          <Eyebrow className="mb-9 block text-[13px] tracking-[0.24em] text-(--smoke)">
            why laazo
          </Eyebrow>
        </Reveal>
        <Reveal
          as="p"
          delayMs={60}
          className="m-0 text-[clamp(30px,5.2vw,68px)] leading-[1.18] tracking-[-0.01em] text-(--sand-300) text-pretty"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You probably stood in the same canteen queue today.{" "}
          <em className="text-(--focus)">Might as well say hi.</em>
        </Reveal>
        <p className="mt-6 max-w-[54ch] text-balance text-lg leading-relaxed text-(--paper-dim) sm:text-xl">
          Laazo helps you meet verified students at your college for dates or
          friendship. You start chatting with a codename. If you’re dating,
          photos stay private until you both choose to share them.
        </p>
      </div>
    </section>
  );
}
