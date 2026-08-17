"use client";

import { useState } from "react";
import { AgeConfirmDialog } from "../AgeConfirmDialog";
import { FormButton } from "../FormButton";
import {
  calculateAgeFromDob,
  getMaxDobIso,
  getMinDobIso,
  isValidDobString,
} from "@/lib/dob";
import { stashPendingSignupDob } from "@/lib/pendingSignupDob";
import { useAuth } from "@/hooks/useAuth";
import type { StepProps } from "../AuthFlow";

export function VerifyAgeStep({ state, update, setError }: StepProps) {
  const { recordUnderageSignup } = useAuth();
  const [dateOfBirth, setDateOfBirth] = useState(state.dateOfBirth);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const isValid = isValidDobString(dateOfBirth);
  const age = isValid ? calculateAgeFromDob(dateOfBirth) : null;

  const handleConfirm = async () => {
    if (age === null) return;

    if (age >= 18) {
      setConfirmOpen(false);
      // Handed off here rather than resubmitted with signup-complete —
      // dateOfBirth belongs to onboarding's own /onboarding/profile-basics
      // contract, not account creation. profile-basics reads this once.
      stashPendingSignupDob(dateOfBirth);
      update({ dateOfBirth, step: "create-password" });
      return;
    }

    setSubmitting(true);
    const error = await recordUnderageSignup(state.email, dateOfBirth);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    setConfirmOpen(false);
    update({ step: "restricted" });
  };

  return (
    <div className="flex flex-col gap-6">
      <p
        className="text-[15px] leading-normal text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        This can&rsquo;t be changed later, so make sure it&rsquo;s right.
      </p>
      <input
        type="date"
        value={dateOfBirth}
        min={getMinDobIso()}
        max={getMaxDobIso()}
        onChange={(event) => setDateOfBirth(event.target.value)}
        className="h-12 rounded-xl border border-(--border-subtle) bg-(--fern-800) px-4 text-[15px] text-(--sand-300) outline-none focus:border-(--sand-500)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      />
      <FormButton
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={!isValid}
      >
        Continue
      </FormButton>
      <AgeConfirmDialog
        open={confirmOpen}
        age={age ?? 0}
        confirming={submitting}
        onConfirm={handleConfirm}
        onDismiss={() => setConfirmOpen(false)}
      />
    </div>
  );
}
