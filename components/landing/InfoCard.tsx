import type { ReactNode } from "react";

type InfoCardTone = "surface" | "solid";

const TONE_CLASSES: Record<InfoCardTone, string> = {
  surface: "border border-(--border-subtle) bg-(--fern-700)",
  solid: "bg-(--fern-800) text-(--sand-300)",
};

interface InfoCardProps {
  children: ReactNode;
  tone?: InfoCardTone;
  className?: string;
}

/** The rounded card shell used for every value-section visual. */
export function InfoCard({
  children,
  tone = "surface",
  className = "",
}: InfoCardProps) {
  return (
    <div
      className={`flex flex-col gap-[18px] rounded-[22px] p-[clamp(28px,3vw,44px)] ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}
