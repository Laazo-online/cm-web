import type { ReactNode } from "react";

interface FeatureCardProps {
  icon: ReactNode;
  title: string;
  description: string;
}

/** One of the three "Encrypted / Never leaked / Yours to erase" privacy cards. */
export function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <div className="rounded-[18px] border border-(--border-subtle) bg-(--fern-700) p-8">
      <div className="text-[30px] text-(--period)">{icon}</div>
      <h3
        className="mt-5 mb-[10px] text-[20px] font-semibold text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {title}
      </h3>
      <p
        className="text-[15px] leading-[1.6] text-(--smoke)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {description}
      </p>
    </div>
  );
}
