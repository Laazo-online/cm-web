"use client";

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

function stepTitle(state: WizardState): string {
  if (state.step === "verify") return "Check your\ninbox.";
  if (state.step === "verify-age") return "How old are you?";
  if (state.step === "create-password") return "Create a\npassword.";
  if (state.step === "reset-password") return "Set a new\npassword.";
  return "You must be 18 to use Laazo.";
}

export function AuthFlow({
  notificationTarget = null,
}: {
  notificationTarget?: string | null;
}) {
  const [state, setState] = useState<WizardState>(INITIAL_STATE);
  const [error, setError] = useState<string | null>(null);

  const update = (patch: Partial<WizardState>) => {
    setError(null);
    setState((prev) => ({ ...prev, ...patch }));
  };

  // The login page validates notification callbacks. Other completed auth
  // flows use the existing server onboarding dispatcher. A document navigation
  // resolves either destination against the newly written session.
  const finish = () => {
    window.location.assign(notificationTarget ?? "/onboarding");
  };

  const back = previousStep(state);
  const stepProps: StepProps = { state, update, error, setError, finish };

  if (state.step === "entry") return <EntryStep {...stepProps} />;

  return (
    <AuthCard
      eyebrow={state.step === "reset-password" ? "Almost there" : undefined}
      subtitle={state.step === "create-password" ? "You'll use this to log back in - no more codes."
        : state.step === "reset-password" ? "This replaces your old password everywhere you're logged in."
        : undefined}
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
