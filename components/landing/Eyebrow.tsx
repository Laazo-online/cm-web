import type { CSSProperties, ReactNode } from "react";

interface EyebrowProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

/**
 * Small mono-spaced uppercase label used throughout the landing page for
 * section kickers, handles, and status text. Callers supply size/tracking/
 * color via `className` — this only fixes the shared font + case treatment.
 */
export function Eyebrow({ children, className = "", style }: EyebrowProps) {
  return (
    <span
      className={`uppercase ${className}`}
      style={{ fontFamily: "var(--font-lz-mono)", ...style }}
    >
      {children}
    </span>
  );
}
