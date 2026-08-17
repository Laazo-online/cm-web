"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { Chip } from "@/components/onboarding/Chip";
import { AgeRangeSlider } from "@/components/onboarding/AgeRangeSlider";
import { AgeConfirmDialog } from "@/components/auth/AgeConfirmDialog";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { FormButton } from "@/components/auth/FormButton";
import {
  calculateAgeFromDob,
  getMaxDobIso,
  getMinDobIso,
  isValidDobString,
} from "@/lib/dob";
import { takePendingSignupDob } from "@/lib/pendingSignupDob";
import { submitProfileBasics, type Gender } from "@/lib/onboarding";
import { blockUnverifiedAccount } from "@/lib/users";

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "woman", label: "Woman" },
  { value: "man", label: "Man" },
  { value: "non_binary", label: "Non-binary" },
];

export default function ProfileBasicsPage() {
  const router = useRouter();

  const [gender, setGender] = useState<Gender | null>(null);
  const [lookingFor, setLookingFor] = useState<Gender[]>([]);
  const [agePreferenceMin, setAgePreferenceMin] = useState(20);
  const [agePreferenceMax, setAgePreferenceMax] = useState(30);

  // `stashEmpty === null` means "still checking sessionStorage"; `true`
  // means VerifyAgeStep's handoff (lib/pendingSignupDob.ts) came up empty —
  // a login-resumed session in a fresh tab/browser, the same edge case
  // cm-app's own fallback covers — so a direct re-entry field is shown
  // below instead of trusting a value that was never actually verified.
  const [stashEmpty, setStashEmpty] = useState<boolean | null>(null);
  const [dateOfBirth, setDateOfBirth] = useState("");

  useEffect(() => {
    // sessionStorage only exists client-side, so this can't be a lazy
    // useState initializer (that also runs during this "use client" page's
    // server render) — it has to be an effect. The setState calls here are
    // a one-time sync from that external store on mount, not a derived-
    // state loop, so the synchronous-setState-in-effect rule doesn't apply
    // cleanly to this case.
    /* eslint-disable react-hooks/set-state-in-effect */
    const stashed = takePendingSignupDob();
    if (stashed) {
      setDateOfBirth(stashed);
      setStashEmpty(false);
    } else {
      setStashEmpty(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const needsDobEntry = stashEmpty === true;
  const dobLoaded = stashEmpty !== null;
  const enteredDobValid = needsDobEntry ? isValidDobString(dateOfBirth) : true;
  const enteredAge =
    enteredDobValid && dateOfBirth ? calculateAgeFromDob(dateOfBirth) : null;

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleLookingFor = (value: Gender) => {
    setLookingFor((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

  const canSubmit =
    !!gender &&
    lookingFor.length > 0 &&
    dobLoaded &&
    !!dateOfBirth &&
    enteredDobValid;

  const doSubmit = async () => {
    if (!gender || !dateOfBirth) return;
    setSubmitting(true);
    setError(null);
    const { error: submitError } = await submitProfileBasics({
      gender,
      lookingFor,
      dateOfBirth,
      agePreferenceMin,
      agePreferenceMax,
    });
    setSubmitting(false);
    if (submitError) {
      setError(submitError);
      return;
    }
    router.push("/onboarding/open-questions");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;

    // A re-entered (never server-verified) date can't be trusted the way
    // the normal handed-off value already is — same AgeConfirmModal
    // treatment as signup's own age gate, and the same permanent
    // consequence if it resolves under 18. See lib/users.ts.
    if (needsDobEntry) {
      setConfirmOpen(true);
      return;
    }
    doSubmit();
  };

  const handleConfirm = async () => {
    if (enteredAge === null) return;
    if (enteredAge >= 18) {
      setConfirmOpen(false);
      doSubmit();
      return;
    }

    setBlocking(true);
    const blockError = await blockUnverifiedAccount();
    setBlocking(false);
    if (blockError) {
      setError(blockError);
      return;
    }
    setConfirmOpen(false);
    router.replace("/restricted");
  };

  return (
    <OnboardingCard step="profile-basics" title="A few basics about you.">
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      <form className="flex flex-col gap-8" onSubmit={handleSubmit}>
        <div className="flex flex-col gap-3">
          <span
            className="text-[13px] font-medium text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            I am a
          </span>
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                selected={gender === opt.value}
                onClick={() => setGender(opt.value)}
              >
                {opt.label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <span
            className="text-[13px] font-medium text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Looking for (choose all that apply)
          </span>
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((opt) => (
              <Chip
                key={opt.value}
                selected={lookingFor.includes(opt.value)}
                onClick={() => toggleLookingFor(opt.value)}
              >
                {opt.label}
              </Chip>
            ))}
          </div>
        </div>

        {needsDobEntry && (
          <div className="flex flex-col gap-2">
            <label
              htmlFor="dob"
              className="text-[13px] font-medium text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              Date of birth
            </label>
            <input
              id="dob"
              type="date"
              value={dateOfBirth}
              min={getMinDobIso()}
              max={getMaxDobIso()}
              onChange={(event) => setDateOfBirth(event.target.value)}
              className="h-12 rounded-xl border border-(--border-subtle) bg-(--fern-800) px-4 text-[15px] text-(--sand-300) outline-none focus:border-(--sand-500)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            />
          </div>
        )}

        <div className="flex flex-col gap-3">
          <span
            className="text-[13px] font-medium text-(--paper-dim)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Comfortable matching with ages
          </span>
          <AgeRangeSlider
            min={agePreferenceMin}
            max={agePreferenceMax}
            onChange={(min, max) => {
              setAgePreferenceMin(min);
              setAgePreferenceMax(max);
            }}
          />
        </div>

        <FormButton disabled={!canSubmit || submitting}>
          {submitting ? "Continuing…" : "Continue"}
        </FormButton>
      </form>

      <AgeConfirmDialog
        open={confirmOpen}
        age={enteredAge ?? 0}
        confirming={blocking}
        onConfirm={handleConfirm}
        onDismiss={() => setConfirmOpen(false)}
      />
    </OnboardingCard>
  );
}
