"use client";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
import { onboardingStepHref } from "@/lib/onboardingStepHref";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { FormButton } from "@/components/auth/FormButton";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { getOnboardingStatus, getTraitQuestions, resolveDatingStepRoute, verifyAvailableAccount, validTraitCatalog, type TraitChoice, type TraitQuestion } from "@/lib/onboarding";

export default function TraitQuestionsPage() {
  const router = useRouter();
  const journey = useOnboardingJourney();
  const [questions, setQuestions] = useState<TraitQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<TraitChoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [, refresh] = useState(0);
  const alive = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chosen = useRef(false);
  const load = useCallback(async () => {
    const generation = ++alive.current;
    setLoading(true); setError(null);
    await journey.queue.drain();
    if (generation !== alive.current) return;
    const priorFailure = journey.queue.failure;
    if (priorFailure?.status === 409) { setError("Your session changed. Please restart onboarding."); setLoading(false); return; }
    const status = await getOnboardingStatus();
    if (generation !== alive.current) return;
    if (status.error || !status.data || !status.subject) { setError(status.error ?? "Could not verify your session."); setLoading(false); return; }
    if (!journey.pin(status.subject)) { setError("Your session changed. Please restart onboarding."); setLoading(false); return; }
    const unavailable = await verifyAvailableAccount(status.subject);
    if (generation !== alive.current) return;
    if (unavailable) { setError(unavailable); setLoading(false); return; }
    if (priorFailure && journey.catalog) {
      const failedIndex = journey.catalog.findIndex(q => q.id === priorFailure.questionId);
      if (failedIndex >= 0) { setQuestions(journey.catalog); setIndex(failedIndex); setChoice(priorFailure.choice); chosen.current = true; setLoading(false); return; }
    }
    const route = resolveDatingStepRoute(status.data);
    if (!journey.queue.failure && (status.data.onboardingStatus === "completed" || ["not_started", "profile_basics"].includes(status.data.onboardingStep))) { router.replace(onboardingStepHref(route)); return; }
    const catalog = await getTraitQuestions(status.subject);
    if (generation !== alive.current) return;
    const data = catalog.data;
    if (catalog.error || !data || !validTraitCatalog(data)) { setError(catalog.error ?? "Questions are unavailable. Please try again."); setLoading(false); return; }
    const ordered = [...data.questions].sort((a,b) => a.position-b.position);
    const failed = journey.queue.failure;
    const next = failed?.questionId ?? data.nextTraitQuestionId;
    if (next === null) { router.replace(onboardingStepHref("/onboarding/photos")); return; }
    const nextIndex = ordered.findIndex(q => q.id === next);
    if (nextIndex < 0) { setError("The next question is unavailable. Please try again."); setLoading(false); return; }
    journey.setCatalog(ordered);
    setQuestions(ordered); setIndex(nextIndex); setChoice(failed?.choice ?? null); chosen.current = !!failed; setLoading(false);
  }, [journey, router]);
  useLayoutEffect(() => { const guard = alive; const clock = timer; return () => { guard.current++; if (clock.current) clearTimeout(clock.current); }; }, []);
  useEffect(() => { const guard = alive; const clock = timer; void Promise.resolve().then(load); return () => { guard.current++; if (clock.current) clearTimeout(clock.current); }; }, [load, version]);
  useEffect(() => journey.queue.subscribe(() => {
    const failed = journey.queue.failure;
    refresh(v => v + 1);
    if (failed) {
      if (timer.current) clearTimeout(timer.current);
      setVersion(v => v + 1);
    }
  }), [journey]);
  const advanceAfterReveal = () => {
    timer.current = setTimeout(() => {
      if (journey.queue.failure) return;
      if (index + 1 >= questions.length) router.replace(onboardingStepHref("/onboarding/photos"));
      else { setIndex(index + 1); setChoice(null); chosen.current = false; }
    }, 2000);
  };
  const select = (value: TraitChoice) => {
    if (chosen.current || journey.queue.failure) return;
    const question = questions[index]; if (!question) return;
    if (journey.queue.enqueue({ questionId: question.id, choice: value })) { chosen.current = true; setChoice(value); advanceAfterReveal(); }
  };
  const retry = () => {
    if (journey.queue.failure?.status === 409) { window.location.assign("/onboarding"); return; }
    if (!journey.queue.failure) return;
    if (journey.queue.retry()) { chosen.current = true; advanceAfterReveal(); }
  };
  const q = questions[index];
  return <OnboardingCard step="trait-questions" title={loading ? "Loading…" : error ? "Couldn’t load questions." : q?.prompt ?? "Quick questions"}>
    {!loading && <SecondaryReturn />}
    {loading ? <p>Loading questions…</p> : error ? <div role="alert"><p>{error}</p><FormButton type="button" onClick={() => error.includes("session changed") ? window.location.assign("/onboarding") : setVersion(v => v + 1)}>{error.includes("session changed") ? "Restart onboarding" : "Try again"}</FormButton></div> : q && <div className="flex flex-col gap-4">
      <p className="text-(--paper-dim)">Question {index + 1} of {questions.length}</p>
      {(["a", "b"] as const).map(value => <button key={value} type="button" aria-pressed={choice === value} disabled={!!choice} onClick={() => select(value)} className={`rounded-xl border p-4 text-left text-(--sand-300) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sand-400) ${choice === value ? "border-(--sand-400) bg-(--fern-600)" : "border-(--border-strong)"}`}>{value === "a" ? q.optionA : q.optionB}</button>)}
      {choice && !journey.queue.failure && <p role="status" className="text-(--sand-400)">{q.percentages === null ? "You’re the first to answer" : q.percentages ? `You’re with ${q.percentages[choice]}% of your campus` : journey.queue.results.has(q.id) ? `You're with ${journey.queue.results.get(q.id)}% of your campus` : "Campus results are unavailable"}</p>}
      {journey.queue.failure && <div role="alert"><p>Couldn’t save your answer. Try again to continue.</p><FormButton type="button" onClick={retry}>Try again</FormButton></div>}
    </div>}
  </OnboardingCard>;
}
