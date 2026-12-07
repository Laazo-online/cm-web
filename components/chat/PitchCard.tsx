import type { ReactNode } from "react";
import type { PitchCardData } from "@/lib/chatApi";

export function PitchPanel({
  title,
  pitch,
  children,
}: {
  title: string;
  pitch: string;
  children?: ReactNode;
}) {
  return (
    <section className="w-fit max-w-[94%] space-y-3 border border-(--hairline) bg-(--surface) p-5 text-(--text) [overflow-wrap:anywhere] rounded-[36px]">
      <h2 className="text-[22px] leading-[27px] tracking-[-0.4px]">{title}</h2>
      <p className="whitespace-pre-wrap text-[15px] leading-[23px]">{pitch}</p>
      {children}
    </section>
  );
}

export function PitchCard({ pitch }: { pitch: PitchCardData }) {
  const highlight = pitch.sharedHighlight;
  return (
    <div className="my-3.5">
      <PitchPanel title="Their pitch" pitch={pitch.pitch}>
        {highlight && (
          <div className="space-y-2 border-t border-(--hairline) pt-4">
            <h3 className="text-[18px] leading-normal text-(--accent) [font-family:var(--font-lz-heading)]">What you have in common</h3>
            <p className="text-sm leading-5 text-(--text-muted)">{highlight.question}</p>
            <p className="text-[15px] leading-[22px]">You both chose: {highlight.answer}</p>
            {highlight.campusPercent != null && (
              <p className="text-[13px] leading-[19px] text-(--text-muted)">
                {highlight.campusPercent}% of your campus chose this at the time you matched
              </p>
            )}
          </div>
        )}
      </PitchPanel>
    </div>
  );
}
