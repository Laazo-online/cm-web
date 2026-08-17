import { Eyebrow } from "./Eyebrow";

interface SectionTagProps {
  number: string;
  label: string;
  labelClassName?: string;
}

/** The "01 · Anonymity" numbered kicker that opens each value section. */
export function SectionTag({
  number,
  label,
  labelClassName = "text-(--smoke)",
}: SectionTagProps) {
  return (
    <div className="flex items-baseline gap-[18px]">
      <span
        className="text-[clamp(54px,7vw,96px)] leading-[0.8] text-(--period)"
        style={{ fontFamily: "var(--font-display)" }}
      >
        {number}
      </span>
      <Eyebrow className={`text-[13px] tracking-[0.24em] ${labelClassName}`}>
        {label}
      </Eyebrow>
    </div>
  );
}
