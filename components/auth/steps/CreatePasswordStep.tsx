import type { StepProps } from "../AuthFlow";

export function CreatePasswordStep(_props: StepProps) {
  return (
    <p className="text-[15px] text-(--paper-dim)" style={{ fontFamily: "var(--font-lz-sans)" }}>
      Password creation is coming in a later step.
    </p>
  );
}
