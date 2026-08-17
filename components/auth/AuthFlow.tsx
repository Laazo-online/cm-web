"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthCard } from "./AuthCard";
import { ErrorBanner } from "./ErrorBanner";
import { EntryStep } from "./steps/EntryStep";
import { VerifyStep } from "./steps/VerifyStep";
import { VerifyAgeStep } from "./steps/VerifyAgeStep";
import { CreatePasswordStep } from "./steps/CreatePasswordStep";
import { ResetPasswordStep } from "./steps/ResetPasswordStep";
import { RestrictedStep } from "./steps/RestrictedStep";

export type AuthMode = "signup" | "login";
export type AuthStepName =
  | "entry"
  | "verify"
  | "verify-age"
  | "create-password"
  | "reset-password"
  | "restricted";

export interface WizardState {
  mode: AuthMode;
  step: AuthStepName;
  email: string;
  dateOfBirth: string;
  resetMode: boolean;
}

export interface StepProps {
  state: WizardState;
  update: (patch: Partial<WizardState>) => void;
  error: string | null;
  setError: (error: string | null) => void;
  finish: () => void;
}

const INITIAL_STATE: WizardState = {
  mode: "signup",
  step: "entry",
  email: "",
  dateOfBirth: "",
  resetMode: false,
};

function previousStep(state: WizardState): AuthStepName | null {
  switch (state.step) {
    case "verify":
      return "entry";
    case "verify-age":
      return "verify";
    case "create-password":
      return "verify-age";
    case "reset-password":
      return "verify";
    default:
      return null;
  }
}

const STEP_EYEBROW: Record<AuthStepName, string> = {
  entry: "Welcome",
  verify: "Check your inbox",
  "verify-age": "Almost there",
  "create-password": "Almost there",
  "reset-password": "Almost there",
  restricted: "",
};

function stepTitle(state: WizardState): string {
  if (state.step === "entry")
    return state.mode === "signup" ? "Your campus email." : "Log back in.";
  if (state.step === "verify") return "Check your inbox.";
  if (state.step === "verify-age") return "How old are you?";
  if (state.step === "create-password") return "Create a password.";
  if (state.step === "reset-password") return "Set a new password.";
  return "You must be 18 to use Laazo.";
}

export function AuthFlow() {
  const router = useRouter();
  const [state, setState] = useState<WizardState>(INITIAL_STATE);
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<WizardState>) => {
    setError(null);
    setState((prev) => ({ ...prev, ...patch }));
  };

  // /onboarding is a server-rendered dispatcher (app/onboarding/page.tsx) —
  // it fetches onboarding status and redirects to the right step (or
  // /welcome if already complete) before anything paints. Every path that
  // reaches "finish" (signup complete, login, password reset complete)
  // wants that same resolution, so they all land here rather than each
  // guessing a destination client-side.
  const finish = () => router.push("/onboarding");

  const back = previousStep(state);
  const stepProps: StepProps = { state, update, error, setError, finish };

  return (
    <AuthCard
      eyebrow={STEP_EYEBROW[state.step]}
      title={stepTitle(state)}
      onBack={
        back
          ? () =>
              update({
                step: back,
                resetMode: back === "entry" ? false : state.resetMode,
              })
          : undefined
      }
    >
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {state.step === "entry" && <EntryStep {...stepProps} />}
      {state.step === "verify" && <VerifyStep {...stepProps} />}
      {state.step === "verify-age" && <VerifyAgeStep {...stepProps} />}
      {state.step === "create-password" && (
        <CreatePasswordStep {...stepProps} />
      )}
      {state.step === "reset-password" && <ResetPasswordStep {...stepProps} />}
      {state.step === "restricted" && <RestrictedStep />}
    </AuthCard>
  );
}
