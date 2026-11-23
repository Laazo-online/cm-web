import { PasswordFields } from "../PasswordFields";
import { isValidDobString } from "@/lib/dob";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function CreatePasswordStep({ state, setError, finish }: StepProps) {
  const { completeSignup } = useAuth();

  return (
    <PasswordFields
      submitLabel="Continue"
      onSubmit={(password) =>
        isValidDobString(state.dateOfBirth)
          ? completeSignup(state.email, password, state.dateOfBirth)
          : Promise.resolve("Your date of birth is missing or invalid. Go back to verify your age.")
      }
      onSuccess={finish}
      onError={setError}
    />
  );
}
