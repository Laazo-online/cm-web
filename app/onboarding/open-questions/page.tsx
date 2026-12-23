"use client";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
import { onboardingStepHref } from "@/lib/onboardingStepHref";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { AnswerBox } from "@/components/onboarding/AnswerBox";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { FormButton } from "@/components/auth/FormButton";
import {
  getOnboardingStatus,
  submitOpenAnswers,
  resolveDatingStepRoute,
  verifyAvailableAccount,
} from "@/lib/onboarding";

export default function OpenQuestionsPage() {
  const router = useRouter();
  const journey = useOnboardingJourney();
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const [version, setVersion] = useState(0);

  const [text, setText] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsResume, setNeedsResume] = useState(false);

  useEffect(() => {
    let active = true;
    const generation = authGeneration();
    (async () => {
      const status = await getOnboardingStatus();
      if (!active || generation !== authGeneration()) return;
      if (!status.subject || status.error || !journey.pin(status.subject)) {
        setLoadError(
          status.error ?? "Your session changed. Please restart onboarding.",
        );
        setLoading(false);
        return;
      }
      if (!status.data) {
        setLoadError("Could not verify onboarding status.");
        setLoading(false);
        return;
      }
      if (
        status.data.onboardingStatus === "completed" ||
        status.data.onboardingStep !== "profile_basics"
      ) {
        router.replace(onboardingStepHref(resolveDatingStepRoute(status.data)));
        return;
      }
      const unavailable = await verifyAvailableAccount(status.subject);
      if (!active || generation !== authGeneration()) return;
      if (unavailable) {
        setLoadError(unavailable);
        setLoading(false);
        return;
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [journey, router, version]);

  const handleRetry = () => {
    setLoading(true);
    setLoadError(null);
    setVersion((v) => v + 1);
  };
  const hasAnswer = text.trim().length >= 20 && text.length <= 250;
  const handleNext = async () => {
    if (!hasAnswer || submitting || !journey.subject) return;
    setSubmitting(true);
    setError(null);
    const generation = authGeneration();
    const { error: submitError, status: submitStatus } =
      await submitOpenAnswers(journey.subject, [
        { questionKey: "pitch_yourself", answerText: text },
      ]);
    if (!mounted.current || !journey.active || generation !== authGeneration())
      return;
    setSubmitting(false);
    if (submitError) {
      setNeedsResume(submitStatus === 409);
      setError(submitError);
      return;
    }
    router.replace(onboardingStepHref("/onboarding/trait-questions"));
  };

  if (loading) {
    return (
      <OnboardingCard step="open-questions" title="Loading…">
        <div className="h-24" />
      </OnboardingCard>
    );
  }

  if (loadError) {
    return (
      <OnboardingCard
        step="open-questions"
        title="Couldn&rsquo;t load your profile."
      >
        <div className="flex flex-col items-center gap-4 py-8">
          <p
            className="text-[14px] text-(--danger)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {loadError}
          </p>
          <FormButton type="button" onClick={handleRetry}>
            Try again
          </FormButton>
        </div>
      </OnboardingCard>
    );
  }

  return (
    <OnboardingCard step="open-questions" title="Pitch yourself">
      <SecondaryReturn />
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      {needsResume && (
        <button
          type="button"
          onClick={() => {
            void (async () => {
              const gen = authGeneration();
              const status = await getOnboardingStatus();
              if (!mounted.current || gen !== authGeneration()) return;
              if (!status.data || status.subject !== journey.subject) {
                setError(status.error ?? "Could not verify your session.");
                return;
              }
              router.replace(
                onboardingStepHref(resolveDatingStepRoute(status.data)),
              );
            })();
          }}
        >
          Resume onboarding
        </button>
      )}
      <div className="flex flex-col gap-6">
        <p>
          What should someone know before saying hi? Leave out names, contact
          details and anything that could identify you.
        </p>
        <div>
          <AnswerBox
            aria-label="Pitch yourself"
            maxLength={250}
            placeholder="I’ll challenge you to badminton and buy chai if I lose…"
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <p className="mt-2 text-sm text-(--paper-dim)">
            20 characters minimum · {text.length}/250
          </p>
        </div>
        <FormButton
          type="button"
          onClick={handleNext}
          disabled={!hasAnswer || submitting}
        >
          {submitting ? "Continuing…" : "Continue"}
        </FormButton>
      </div>
    </OnboardingCard>
  );
}
