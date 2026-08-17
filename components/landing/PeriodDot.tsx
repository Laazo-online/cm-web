interface PeriodDotProps {
  className?: string;
  animated?: boolean;
  delayMs?: number;
}

/** The signature terracotta "." — closes the wordmark and each headline clause. */
export function PeriodDot({
  className = "text-(--period)",
  animated = false,
  delayMs = 0,
}: PeriodDotProps) {
  return (
    <span
      className={`inline-block ${className} ${animated ? "lz-anim-dot" : ""}`}
      style={animated ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      .
    </span>
  );
}
