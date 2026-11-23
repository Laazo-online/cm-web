"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { Chip } from "@/components/onboarding/Chip";
import { AgeRangeSlider } from "@/components/onboarding/AgeRangeSlider";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { FormButton } from "@/components/auth/FormButton";
import { submitProfileBasics, type Gender } from "@/lib/onboarding";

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

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleLookingFor = (value: Gender) => {
    setLookingFor((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

  const canSubmit = !!gender && lookingFor.length > 0;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !gender || submitting) return;
    setSubmitting(true);
    setError(null);
    const { error: submitError } = await submitProfileBasics({
      gender,
      lookingFor,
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

    </OnboardingCard>
  );
}
