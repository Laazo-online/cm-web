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
          Every other app asks you to{" "}
          <em className="text-(--smoke) italic">perform</em>. Curate the photos.
          Polish the bio. Perform the version of you that gets the likes.{" "}
          <span className="text-(--period)">Laazo asks for none of it.</span>{" "}
          Just you, behind a codename, talking to someone who goes to your
          school.
        </Reveal>
      </div>
    </section>
  );
}
