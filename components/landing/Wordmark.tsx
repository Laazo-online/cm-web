import { PeriodDot } from "./PeriodDot";

interface WordmarkProps {
  className?: string;
  dotClassName?: string;
  /** Plays the on-mount rise/pop entrance used in the hero. */
  animated?: boolean;
  dotDelayMs?: number;
}

/** The "laazo." wordmark with its signature terracotta period. */
export function Wordmark({
  className = "",
  dotClassName = "text-(--period)",
  animated = false,
  dotDelayMs = 0,
}: WordmarkProps) {
  return (
    <span className={className} style={{ fontFamily: "var(--font-display)" }}>
      laazo
      <PeriodDot
        className={dotClassName}
        animated={animated}
        delayMs={dotDelayMs}
      />
    </span>
  );
}
