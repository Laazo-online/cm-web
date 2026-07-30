import type { StepProps } from "../AuthFlow";

export function VerifyStep({ state }: StepProps) {
  return (
    <p className="text-[15px] text-(--paper-dim)" style={{ fontFamily: "var(--font-lz-sans)" }}>
      OTP verification for {state.email || "your email"} is coming in a later step.
    </p>
  );
}
