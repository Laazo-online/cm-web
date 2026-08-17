import { PasswordFields } from "../PasswordFields";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function ResetPasswordStep({ setError, finish }: StepProps) {
  const { completePasswordReset } = useAuth();

  return (
    <PasswordFields
      submitLabel="Save password"
      onSubmit={completePasswordReset}
      onSuccess={finish}
      onError={setError}
    />
  );
}
