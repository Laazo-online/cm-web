import { PasswordFields } from "../PasswordFields";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function CreatePasswordStep({ state, setError, finish }: StepProps) {
  const { completeSignup } = useAuth();

  return (
    <PasswordFields
      submitLabel="Continue"
      onSubmit={(password) => completeSignup(state.email, password)}
      onSuccess={finish}
      onError={setError}
    />
  );
}
