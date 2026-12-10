"use client";
import { QuestionFilters } from "@/components/onboarding/QuestionFilters";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { IconChevronLeft } from "@/components/icons";
import { FormButton } from "@/components/auth/FormButton";
import { useWizardSteps } from "@/hooks/useWizardSteps";
import { authGeneration } from "@/lib/authLifecycle";
import { getRetakeQuestions, submitRetake } from "@/lib/profileMedia";
import { retakeOwner, type RetakeMode } from "@/lib/retakeState";
import type { OpenQuestion } from "@/lib/onboarding";

export function RetakeQuestions({ subject, mode, returnPath }: {
  subject: string; mode: RetakeMode; returnPath: string;
}) {
  const router = useRouter();
  const { step, advance, back, leave } = useWizardSteps();
  const [owner] = useState(() => retakeOwner(subject, authGeneration(), mode));
  const state = useSyncExternalStore(owner.subscribe, owner.snapshot, owner.serverSnapshot);
  const [category, setCategory] = useState<string | null>(null);
  const [questions, setQuestions] = useState<OpenQuestion[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [retryReady, setRetryReady] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (state.kind !== "uncertain" || !state.retryAt) return;
    const timer = setTimeout(() => setRetryReady(true), Math.max(0, state.retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [state]);
  useEffect(() => {
    let active = true;
    const generation = authGeneration();
    getRetakeQuestions(subject, mode).then(rows => {
      if (!active || generation !== authGeneration()) return;
      setQuestions(rows);
      const draft = rows.filter(q => q.answerText);
      if (draft.length) {
        setSelected(draft.map(q => q.key));
        setAnswers(Object.fromEntries(draft.map(q => [q.key, q.answerText!])));
      }
    }, err => {
      if (active && generation === authGeneration()) setError(err instanceof Error ? err.message : "Could not load questions.");
    });
    return () => { active = false; };
  }, [subject, mode, version]);
  useEffect(() => { input.current?.focus(); }, [step]);
  const question = questions.find(q => q.key === selected[step]);
  const statusOnly = state.kind === "pending" || state.kind === "uncertain" || state.kind === "saved";
  const returnToYou = () => leave(() => router.replace(returnPath));
  async function next() {
    if (!question || step < 2) { advance(); return; }
    if (selected.length !== 3 || selected.some(key => !answers[key]?.trim())) return;
    const result = await owner.submit(() => submitRetake(subject, mode, selected.map(questionKey => ({
      questionKey, answerText: answers[questionKey],
    }))));
    if (result.kind === "saved") returnToYou();
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-6 px-6 py-6 text-(--text)">
      <button aria-label="Back" onClick={question && !statusOnly ? back : returnToYou}
        className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-(--border-subtle) bg-(--surface) px-4 font-semibold hover:bg-(--surface-muted)">
        <IconChevronLeft size={18} /> Back
      </button>
      {statusOnly ? (
        <section className="flex flex-1 items-center justify-center pb-16">
          <div className="w-full max-w-sm rounded-3xl border border-(--border-subtle) bg-(--surface) px-6 py-9 text-center">
            <div role="status">
              {state.kind === "pending" && <span aria-hidden="true" className="mx-auto mb-5 block size-8 rounded-full border-[3px] border-(--accent)/25 border-t-(--accent) motion-safe:animate-spin" />}
              <h1 className="text-3xl leading-tight [font-family:var(--font-lz-heading)]">
                {state.kind === "pending" ? "Updating your answers" : state.kind === "saved" ? "Answers updated" : "Update unconfirmed"}
              </h1>
              <p className="mt-3 leading-relaxed text-(--paper-dim)">
                {state.kind === "pending" ? `We’re preparing your ${mode === "dating" ? "Dating" : "Friends"} pitch.`
                  : state.kind === "saved" ? "Your new answers are saved."
                  : retryReady ? "You can try submitting your answers again." : "We couldn’t confirm your update. You can try again shortly."}
              </p>
            </div>
            {(state.kind === "saved" || retryReady) &&
              <button className="mt-6 min-h-12 rounded-full bg-(--accent) px-6 font-semibold text-(--accent-text)"
                onClick={() => { if (owner.reset()) setRetryReady(false); }}>Retake questions</button>}
          </div>
        </section>
      ) : <>
        <h1 className="text-[28px] leading-tight tracking-tight [font-family:var(--font-lz-heading)]">
          {question?.text ?? "Pick 3 to answer."}
        </h1>
        {state.kind === "failed" && <p role="alert">{state.error}</p>}
        {error ? <div role="alert">{error} <button onClick={() => { setError(null); setVersion(v => v + 1); }}>Try again</button></div>
          : !questions.length ? <p role="status">Loading questions…</p>
          : question ? <textarea ref={input} aria-label={question.text} placeholder="Take your time…"
              maxLength={2000} value={answers[question.key] ?? ""}
              onChange={e => setAnswers({ ...answers, [question.key]: e.target.value })}
              className="min-h-40 rounded-[22px] border border-(--border-subtle) bg-(--surface) p-5 text-base" />
          : <div className="grid gap-2.5">
              {mode === "dating" && <QuestionFilters questions={questions} value={category} onChange={setCategory} />}
              {questions.filter(q => !category || q.category === category).map(q => {
                const picked = selected.includes(q.key);
                return <button key={q.key} aria-pressed={picked} disabled={!picked && selected.length >= 3}
                  onClick={() => setSelected(prev => prev.includes(q.key) ? prev.filter(key => key !== q.key) : prev.length < 3 ? [...prev, q.key] : prev)}
                  className="rounded-[22px] border border-(--border-subtle) p-[18px] text-left text-[15px] leading-[21px] aria-pressed:border-(--focus) aria-pressed:bg-(--accent)/10 aria-pressed:font-semibold disabled:opacity-40">
                  {q.text}
                </button>;
              })}
            </div>}
        <div className="mt-auto">
          <FormButton disabled={selected.length !== 3 || (!!question && !answers[question.key]?.trim())} onClick={next}>
            {question && step < 2 ? "Next" : "Continue"}
          </FormButton>
        </div>
      </>}
    </main>
  );
}
