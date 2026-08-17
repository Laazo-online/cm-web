"use client";

import { useState, type FormEvent } from "react";
import { FormButton } from "./FormButton";
import { FormInput } from "./FormInput";
import { validatePassword } from "@/lib/passwordValidation";

interface PasswordFieldsProps {
  submitLabel: string;
  onSubmit: (password: string) => Promise<string | null>;
  onSuccess: () => void;
  onError: (error: string) => void;
}

// Shared by CreatePasswordStep (signup) and ResetPasswordStep (forgot
// password) — same password + confirm shape, different onSubmit/onSuccess.
export function PasswordFields({
  submitLabel,
  onSubmit,
  onSuccess,
  onError,
}: PasswordFieldsProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const strengthError = validatePassword(password);
    if (strengthError) {
      onError(strengthError);
      return;
    }
    if (password !== confirm) {
      onError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    const error = await onSubmit(password);
    setSubmitting(false);
    if (error) {
      onError(error);
      return;
    }
    onSuccess();
  };

  return (
    <form className="flex flex-col gap-5" onSubmit={handleSubmit}>
      <FormInput
        label="Password"
        type="password"
        placeholder="At least 8 characters"
        autoCapitalize="none"
        autoCorrect="off"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={submitting}
        required
      />
      <FormInput
        label="Confirm password"
        type="password"
        placeholder="Re-enter your password"
        autoCapitalize="none"
        autoCorrect="off"
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
        disabled={submitting}
        required
      />
      <FormButton
        disabled={submitting || password.length < 8 || confirm.length < 8}
      >
        {submitting ? "Saving…" : submitLabel}
      </FormButton>
    </form>
  );
}
