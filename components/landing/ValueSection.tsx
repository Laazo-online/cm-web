import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { SectionTag } from "./SectionTag";

type ValueSectionTheme = "dark" | "light";

const THEME_CLASSES: Record<
  ValueSectionTheme,
  { section: string; heading: string; body: string; tagLabel: string }
> = {
  dark: {
    section: "border-t border-(--border-subtle) bg-(--fern-900)",
    heading: "text-(--sand-300)",
    body: "text-(--paper-dim)",
    tagLabel: "text-(--smoke)",
  },
  light: {
    section: "bg-(--sand-500)",
    heading: "text-(--accent-text)",
    body: "text-[rgb(from_var(--accent-text)_r_g_b_/_0.85)]",
    tagLabel: "text-[rgb(from_var(--accent-text)_r_g_b_/_0.75)]",
  },
};

interface ValueSectionProps {
  id: string;
  index: string;
  eyebrow: string;
  heading: ReactNode;
  description: ReactNode;
  visual: ReactNode;
  theme: ValueSectionTheme;
  /** Gives the visual column the wider share of the grid (section 03). */
  visualWider?: boolean;
}

/**
 * The two-column "numbered claim + supporting visual" layout shared by the
 * anonymity, guaranteed-matches, and verified-students sections.
 */
export function ValueSection({
  id,
  index,
  eyebrow,
  heading,
  description,
  visual,
  theme,
  visualWider = false,
}: ValueSectionProps) {
  const classes = THEME_CLASSES[theme];

  return (
    <section
      id={id}
      className={`px-6 py-[clamp(72px,12vh,150px)] sm:px-[clamp(24px,5vw,72px)] ${classes.section}`}
    >
      <div
        className={`mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-[clamp(40px,7vw,110px)] ${
          visualWider
            ? "lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]"
            : "lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
        }`}
      >
        <div>
          <Reveal className="mb-7">
            <SectionTag
              number={index}
              label={eyebrow}
              labelClassName={classes.tagLabel}
            />
          </Reveal>
          <Reveal
            as="h2"
            delayMs={60}
            className={`mb-[26px] text-[clamp(38px,5.6vw,76px)] leading-[1.02] font-normal tracking-[-0.015em] text-pretty ${classes.heading}`}
            style={{ fontFamily: "var(--font-lz-heading)" }}
          >
            {heading}
          </Reveal>
          <Reveal
            delayMs={120}
            className={`max-w-[46ch] text-[clamp(17px,1.5vw,20px)] leading-[1.7] ${classes.body}`}
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {description}
          </Reveal>
        </div>
        <Reveal delayMs={0}>{visual}</Reveal>
      </div>
    </section>
  );
}
