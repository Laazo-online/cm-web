"use client";
import { QuestionFilters } from "@/components/onboarding/QuestionFilters";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
import { useWizardSteps } from "@/hooks/useWizardSteps";
import { onboardingStepHref } from "@/lib/onboardingStepHref";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { FormButton } from "@/components/auth/FormButton";
import {
  getOpenQuestions,
  getOnboardingStatus,
  submitOpenAnswers,
  resolveDatingStepRoute,
  verifyAvailableAccount,
  type OpenQuestion,
} from "@/lib/onboarding";

const PICK_COUNT = 3;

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

  const [category, setCategory] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<OpenQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
  const {step, advance, back, leave} = useWizardSteps();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsResume, setNeedsResume] = useState(false);

  // Applying the result happens after getOpenQuestions' promise resolves,
  // never synchronously — so calling it from either the mount effect's own
  // inline IIFE (matching hooks/useAuth.tsx's fetch-on-mount shape) or
  // handleRetry's .then() is fine. The effect calls its own inline copy
  // rather than a shared named function so the effect body itself never
  // synchronously reaches a setState call.
  const applyCatalogResult = ({
    data,
    error: fetchError,
  }: Awaited<ReturnType<typeof getOpenQuestions>>) => {
    if (fetchError || !data) {
      setLoadError(fetchError ?? "Could not load questions.");
    } else {
      setCatalog(data.questions);
    }
    setLoading(false);
  };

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
      const result = await getOpenQuestions();
      if (active && generation === authGeneration()) applyCatalogResult(result);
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

  const selectedQuestions = selectedKeys
    .map((key) => catalog.find((q) => q.key === key))
    .filter((q): q is OpenQuestion => q !== undefined);

  const toggleSelected = (key: string) => {
    setSelectedKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= PICK_COUNT) return prev;
      return [...prev, key];
    });
  };

  const startAnswering = () => {
    if (selectedKeys.length !== PICK_COUNT) return;
    advance();
  };

  const handleNext = async () => {
    const isLast = step === selectedQuestions.length - 1;
    if (!isLast) {
      advance();
      return;
    }

    setSubmitting(true);
    setError(null);
    const generation = authGeneration();
    if (!journey.subject) return;
    const { error: submitError, status: submitStatus } =
      await submitOpenAnswers(
        journey.subject,
        selectedQuestions.map((question) => ({
          questionKey: question.key,
          answerText: answers[question.key] ?? "",
        })),
      );
    if (!mounted.current || !journey.active || generation !== authGeneration())
      return;
    setSubmitting(false);
    if (submitError) {
      setNeedsResume(submitStatus === 409);
      setError(submitError);
      return;
    }
    leave(() => router.replace(onboardingStepHref("/onboarding/trait-questions")));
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
        title="Couldn&rsquo;t load questions."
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

  if (step < 0 || selectedQuestions.length !== PICK_COUNT) {
    return (
      <OnboardingCard
        step="open-questions"
        title={`Pick ${PICK_COUNT} to answer.`}
        subtitle={<span role="status">{selectedKeys.length} of {PICK_COUNT} selected</span>}
      >
        <SecondaryReturn />
        <div className="flex flex-col gap-6">
          <QuestionFilters questions={catalog} value={category} onChange={setCategory} />
          <div className="divide-y divide-(--border-subtle)">
            {catalog.filter(q => !category || q.category === category).map((q) => {
              const selected = selectedKeys.includes(q.key);
              const disabled = !selected && selectedKeys.length >= PICK_COUNT;
              return (
                <button
                  key={q.key}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => toggleSelected(q.key)}
                  className="flex min-h-14 w-full items-center justify-between gap-5 px-2 py-4 text-left text-base leading-6 text-(--text) enabled:hover:bg-(--surface-muted) aria-pressed:bg-(--surface-inset) disabled:text-(--text-faint)"
                >
                  <span>{q.text}</span>
                  <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-md border ${selected ? "border-(--accent) bg-(--accent) text-(--accent-text)" : "border-(--text-faint)"}`}>
                    {selected && <CheckIcon size={14} weight="bold" />}
                  </span>
                </button>
              );
            })}
          </div>
          <FormButton
            type="button"
            onClick={startAnswering}
            disabled={selectedKeys.length !== PICK_COUNT}
          >
            Continue
          </FormButton>
        </div>
      </OnboardingCard>
    );
  }

  const question = selectedQuestions[step];
  const text = answers[question.key] ?? "";
  const hasAnswer = text.trim().length > 0;
  const isLast = step === selectedQuestions.length - 1;

  return (
    <OnboardingCard
      step="open-questions"
      title={question.text}
      onBack={submitting ? undefined : back}
    >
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
              router.replace(onboardingStepHref(resolveDatingStepRoute(status.data)));
            })();
          }}
        >
          Resume onboarding
        </button>
      )}
      <div className="flex flex-col gap-6">
        <textarea
          rows={5}
          placeholder="Take your time…"
          value={text}
          onChange={(event) =>
            setAnswers({ ...answers, [question.key]: event.target.value })
          }
          className="rounded-xl border border-(--border-subtle) bg-(--fern-800) p-4 text-[15px] leading-normal text-(--sand-300) outline-none focus:border-(--sand-500)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        />
        <FormButton
          type="button"
          onClick={handleNext}
          disabled={!hasAnswer || submitting}
        >
          {submitting ? "Continuing…" : isLast ? "Continue" : "Next"}
        </FormButton>
      </div>
    </OnboardingCard>
  );
}
