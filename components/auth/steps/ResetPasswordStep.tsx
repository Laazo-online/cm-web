import type { StepProps } from "../AuthFlow";

export function ResetPasswordStep(_props: StepProps) {
  return (
    <p className="text-[15px] text-(--paper-dim)" style={{ fontFamily: "var(--font-lz-sans)" }}>
      Password reset is coming in a later step.
    </p>
  );
}
