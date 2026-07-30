import type { StepProps } from "../AuthFlow";

export function VerifyAgeStep(_props: StepProps) {
  return (
    <p className="text-[15px] text-(--paper-dim)" style={{ fontFamily: "var(--font-lz-sans)" }}>
      The age check is coming in a later step.
    </p>
  );
}
