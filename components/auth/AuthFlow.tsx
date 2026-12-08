"use client";

import { useWizardSteps } from "@/hooks/useWizardSteps";
import { useState } from "react";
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
    case "reset-password":
      return "entry";
    default:
      return null;
  }
}

function stepTitle(state: WizardState): string {
  if (state.step === "verify") return "Check your\ninbox.";
  if (state.step === "verify-age") return "How old are you?";
  if (state.step === "create-password") return "Create a\npassword.";
  if (state.step === "reset-password") return "Set a new\npassword.";
  return "You must be 18 to use Laazo.";
}

export function AuthFlow({
  notificationTarget = null,
  initialMode = "signup",
}: {
  initialMode?: AuthMode;
  notificationTarget?: string | null;
}) {
  const steps = useWizardSteps();
  const [draft, setState] = useState<WizardState>({ ...INITIAL_STATE, mode: initialMode });
  const [error, setError] = useState<string | null>(null);

  const canReturnToEntry = draft.step === "verify" || draft.step === "reset-password";
  const state: WizardState = canReturnToEntry && steps.step < 0
    ? { ...draft, step: "entry", resetMode: false }
    : draft;

  const update = (patch: Partial<WizardState>) => {
    setError(null);
    const apply = () => setState({ ...state, ...patch });
    if (patch.step === "verify" && state.step === "entry") steps.advance();
    if (state.step === "verify" && patch.step === "verify-age") steps.leave(apply);
    else apply();
  };

  // The login page validates notification callbacks. Other completed auth
  // flows use the existing server onboarding dispatcher. A document navigation
  // resolves either destination against the newly written session.
  const finish = () => {
    steps.leave(() => window.location.replace(notificationTarget ?? "/onboarding"));
  };

  const back = previousStep(state);
  const stepProps: StepProps = { state, update, error, setError, finish };

  if (state.step === "entry") return <EntryStep {...stepProps} />;

  return (
    <AuthCard
      eyebrow={state.step === "reset-password" ? "Almost there" : undefined}
      subtitle={state.step === "create-password" ? "You'll use this to log back in without a code."
        : state.step === "reset-password" ? "This replaces your old password everywhere you're logged in."
        : undefined}
      title={stepTitle(state)}
      onBack={back ? steps.back : undefined}
    >
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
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
