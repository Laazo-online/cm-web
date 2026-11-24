"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import {
  getFriendsQuestions,
  getOnboardingStatus,
  startMode,
  submitFriendsAnswers,
  type OpenQuestion,
} from "@/lib/onboarding";
import { FriendsSubmission } from "@/lib/friendsSubmission";
import { FormButton } from "@/components/auth/FormButton";
export default function FriendsQuestions() {
  const router = useRouter(),
    journey = useOnboardingJourney();
  const mounted = useRef(false);
  const submitting = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [catalog, setCatalog] = useState<OpenQuestion[]>([]),
    [selected, setSelected] = useState(journey.friendsSelected),
    [answers, setAnswers] = useState(journey.friendsAnswers),
    [step, setStep] = useState(-1),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(true),
    [version, setVersion] = useState(0),
    [subject, setSubject] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const gen = authGeneration();
    const current = () => active && journey.active && gen === authGeneration();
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
        setBusy(false);
        return;
      }
      if (status.data.friends.completed) {
        router.replace("/friends");
        return;
      }
      const start = await startMode(status.subject, "friends");
      if (!current()) return;
      if (start.error) {
        setError(start.error);
        setBusy(false);
        return;
      }
      const result = await getFriendsQuestions(status.subject);
      if (!current()) return;
      if (result.error || !result.data)
        setError(result.error ?? "Could not load questions.");
      else {
        setSubject(status.subject);
        setCatalog(result.data.questions);
      }
      setBusy(false);
    })();
    return () => {
      active = false;
    };
  }, [journey, router, version]);
  function toggle(key: string) {
    const next = selected.includes(key)
      ? selected.filter((x) => x !== key)
      : selected.length < 3
        ? [...selected, key]
        : selected;
    journey.setFriendsSelected(next);
    setSelected(next);
  }
  function answer(value: string) {
    const next = { ...answers, [selected[step]]: value };
    journey.setFriendsAnswers(next);
    setAnswers(next);
  }
  async function finish() {
    if (!subject || busy || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    const gen = authGeneration();
    const current = () =>
      mounted.current &&
      journey.active &&
      gen === authGeneration() &&
      journey.subject === subject;
    {
      const prior = await getOnboardingStatus();
      if (!current()) return;
      if (prior.subject !== subject || !prior.data) {
        setError(prior.error ?? "Could not check your profile.");
        submitting.current = false;
        setBusy(false);
        return;
      }
      if (prior.data.friends.completed) {
        router.push("/onboarding/friends/done");
        return;
      }
      if (journey.friendsRetryAfter && Date.now() < journey.friendsRetryAfter) {
        setError(
          "Your previous submission may still be finishing. Check again shortly before retrying.",
        );
        submitting.current = false;
        setBusy(false);
        return;
      }
    }
    const submission = new FriendsSubmission(
      () =>
        submitFriendsAnswers(
          subject,
          selected.map((questionKey) => ({
            questionKey,
            answerText: answers[questionKey] ?? "",
          })),
        ),
      async () => {
        const status = await getOnboardingStatus();
        if (status.subject !== subject || !status.data)
          throw new Error(status.error ?? "Could not check status.");
        return { completed: status.data.friends.completed };
      },
      current,
    );
    const result = await submission.run();
    if (!current() || result.kind === "stale") return;
    if (result.kind === "pending") {
      journey.setFriendsPending(result.error ?? null);
    } else journey.clearFriendsError();
    router.push("/onboarding/friends/done");
  }
  const current = catalog.find((q) => q.key === selected[step]);
  return (
    <main className="min-h-screen bg-(--fern-800) p-6 text-(--paper-dim)">
      <div className="mx-auto max-w-xl space-y-6 rounded-3xl bg-(--fern-700) p-8">
        <h1 className="text-3xl text-(--sand-300)">Friends questions</h1>
        {error && <div role="alert">{error}</div>}
        {busy ? (
          <p>Setting up your Friends profile...</p>
        ) : !subject ? (
          <button
            onClick={() => {
              setBusy(true);
              setError(null);
              setVersion((v) => v + 1);
            }}
          >
            Try again
          </button>
        ) : step < 0 ? (
          <>
            <p>Choose three questions ({selected.length}/3).</p>
            {catalog.map((q) => (
              <label key={q.key} className="block rounded-xl border p-3">
                <input
                  type="checkbox"
                  checked={selected.includes(q.key)}
                  onChange={() => toggle(q.key)}
                />{" "}
                {q.text}
              </label>
            ))}
            <FormButton
              type="button"
              disabled={selected.length !== 3}
              onClick={() => setStep(0)}
            >
              Continue
            </FormButton>
          </>
        ) : (
          current && (
            <>
              <p>Question {step + 1} of 3</p>
              <label className="block" htmlFor="answer">
                {current.text}
              </label>
              <textarea
                id="answer"
                className="min-h-40 w-full rounded-xl border border-(--border-subtle) bg-(--fern-900) p-3 text-(--paper-dim)"
                maxLength={2000}
                value={answers[current.key] ?? ""}
                onChange={(e) => answer(e.target.value)}
              />
              <p>{(answers[current.key] ?? "").length}/2000</p>
              <button type="button" onClick={() => setStep(step - 1)}>
                Back
              </button>
              <FormButton
                type="button"
                disabled={!(answers[current.key] ?? "").trim()}
                onClick={() => (step === 2 ? void finish() : setStep(step + 1))}
              >
                {step === 2 ? "Finish" : "Continue"}
              </FormButton>
            </>
          )
        )}
      </div>
    </main>
  );
}
