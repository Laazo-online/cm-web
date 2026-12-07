"use client";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
import { onboardingStepHref } from "@/lib/onboardingStepHref";

import { useEffect, useRef, useState } from "react";
import { YouConfirmSheet } from "@/components/onboarding/YouSheet";
import { useRouter } from "next/navigation";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { Chip } from "@/components/onboarding/Chip";
import { AgeRangeSlider } from "@/components/onboarding/AgeRangeSlider";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { FormButton } from "@/components/auth/FormButton";
import {
  getOnboardingStatus,
  resolveOnboardingRoute,
  verifyAvailableAccount,
  resolveDatingStepRoute,
  submitProfileBasics,
  type Gender,
} from "@/lib/onboarding";

const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "woman", label: "Woman" },
  { value: "man", label: "Man" },
  { value: "non_binary", label: "Non-binary" },
];

export default function ProfileBasicsPage() {
  const router = useRouter();
  const journey = useOnboardingJourney();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const generation = authGeneration();
    const current = () =>
      active && journey.active && generation === authGeneration();
    (async () => {
      const status = await getOnboardingStatus();
      if (!current()) return;
      if (
        status.error ||
        !status.data ||
        !status.subject ||
        !journey.pin(status.subject)
      ) {
        setError(
          status.error ?? "Your session changed. Please restart onboarding.",
        );
        return;
      }
      if (
        status.data.onboardingStatus === "completed" ||
        (status.data.onboardingStep !== "not_started" &&
          resolveDatingStepRoute(status.data) !== "/onboarding/profile-basics")
      ) {
        router.replace(onboardingStepHref(resolveDatingStepRoute(status.data)));
        return;
      }
      if (!status.data.dating.started) {
        router.replace(resolveOnboardingRoute(status.data));
        return;
      }
      const unavailable = await verifyAvailableAccount(status.subject);
      if (!current()) return;
      if (unavailable) {
        setError(unavailable);
        return;
      }
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [journey, router, version]);

  const [gender, setGender] = useState<Gender | null>(null);
  const [confirmingGender, setConfirmingGender] = useState(false);
  const [lookingFor, setLookingFor] = useState<Gender[]>([]);
  const [agePreferenceMin, setAgePreferenceMin] = useState(20);
  const [agePreferenceMax, setAgePreferenceMax] = useState(30);

  const [submitting, setSubmitting] = useState(false);
  const toggleLookingFor = (value: Gender) => {
    setLookingFor((prev) =>
      prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
    );
  };

  const canSubmit = !!gender && lookingFor.length > 0;

  const confirmAndSave = async () => {
    if (!confirmingGender || !canSubmit || !gender || submitting || !journey.subject) return;
    setConfirmingGender(false);
    setSubmitting(true);
    setError(null);
    const generation = authGeneration();
    const { error: submitError } = await submitProfileBasics(journey.subject, {
      gender,
      lookingFor,
      agePreferenceMin,
      agePreferenceMax,
    });
    if (!mounted.current || !journey.active || generation !== authGeneration())
      return;
    if (submitError) {
      setSubmitting(false);
      setError(submitError);
      return;
    }
    router.replace(onboardingStepHref("/onboarding/open-questions"));
  };

  return (
    <OnboardingCard step="profile-basics" title="A few basics about you.">
      {ready && !submitting && <SecondaryReturn />}
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {!ready ? (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setVersion((v) => v + 1);
          }}
        >
          Try again
        </button>
      ) : (
        <form className="flex flex-col gap-8" onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit && !submitting) setConfirmingGender(true);
        }}>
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
            {submitting ? "Saving…" : "Next"}
          </FormButton>
        </form>
      )}
      {confirmingGender && (
        <YouConfirmSheet
          title="Confirm your dating identity"
          body={`You selected ${GENDER_OPTIONS.find(option => option.value === gender)?.label}. This cannot be changed later in the app, so please make sure it is correct.`}
          cancelLabel="Back and edit"
          confirmLabel="Confirm"
          onClose={() => setConfirmingGender(false)}
          onConfirm={confirmAndSave}
        />
      )}
    </OnboardingCard>
  );
}
