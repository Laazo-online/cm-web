import type { ReactNode } from "react";

type IconRowTone = "default" | "muted" | "highlight";

const TEXT_TONE_CLASSES: Record<IconRowTone, string> = {
  default: "font-medium text-(--sand-300)",
  muted: "font-medium text-(--smoke)",
  highlight: "font-semibold text-(--accent-text)",
};

interface IconRowProps {
  icon: ReactNode;
  children: ReactNode;
  tone?: IconRowTone;
  divider?: boolean;
  textClassName?: string;
}

/** An icon + label row, used for the checklist-style cards in the value sections. */
export function IconRow({
  icon,
  children,
  tone = "default",
  divider = false,
  textClassName,
}: IconRowProps) {
  const highlight = tone === "highlight";

  return (
    <div
      className={[
        "flex items-center gap-4",
        highlight
          ? "mt-1 rounded-[14px] bg-(--sand-500) px-[18px] py-4"
          : "py-4",
        divider && !highlight ? "border-b border-(--border-subtle)" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {icon}
      <span
        className={`text-[17px] ${textClassName ?? TEXT_TONE_CLASSES[tone]}`}
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {children}
      </span>
    </div>
  );
}
