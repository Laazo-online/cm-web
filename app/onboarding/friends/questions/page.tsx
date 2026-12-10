"use client";
import { IconChevronLeft } from "@/components/icons";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
import { useWizardSteps } from "@/hooks/useWizardSteps";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import {
  getFriendsQuestions,
  getOnboardingStatus,
  resolveOnboardingRoute,
  verifyAvailableAccount,
  submitFriendsAnswers,
  type OpenQuestion,
} from "@/lib/onboarding";
import { friendsOwner, friendsSubmissionDestination } from "@/lib/friendsSubmission";
import { FormButton } from "@/components/auth/FormButton";
export default function FriendsQuestions() {
  const router = useRouter(),
    journey = useOnboardingJourney();
  const {step, advance, back, leave} = useWizardSteps();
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
        friendsOwner(status.subject, gen).confirm();
        router.replace("/friends");
        return;
      }
      const recovering = status.data.friends.pitchRecovery === "unavailable" &&
        new URLSearchParams(window.location.search).get("recover") === "1";
      if (status.data.friends.pitchRecovery && !recovering) {
        router.replace("/friends");
        return;
      }
      const owner = friendsOwner(status.subject, gen);
      if (recovering) owner.allowRecovery();
      const running = owner.pending();
      const previous = owner.snapshot();
      if (running) {
        const result = await running;
        if (!current()) return;
        if (result.kind !== "rejected") {
          router.replace(friendsSubmissionDestination(result));
          return;
        }
        setError(result.error ?? "Could not save answers.");
      } else if (
        previous &&
        (previous.kind === "ready" ||
          previous.kind === "acknowledged" ||
          previous.kind === "queued" ||
          (previous.kind === "ambiguous" && !journey.consumeFriendsRetry()))
      ) {
        router.replace(friendsSubmissionDestination(previous));
        return;
      }
      if (!status.data.friends.started && !recovering) {
        router.replace(resolveOnboardingRoute(status.data));
        return;
      }
      const unavailable = await verifyAvailableAccount(status.subject);
      if (!current()) return;
      if (unavailable) {
        setError(unavailable);
        setBusy(false);
        return;
      }
      const result = await getFriendsQuestions(status.subject, recovering);
      if (!current()) return;
      if (result.error || !result.data)
        setError(result.error ?? "Could not load questions.");
      else {
        setSubject(status.subject);
        setCatalog(result.data.questions);
        const keys = new Set(result.data.questions.map((q) => q.key));
        const draft = result.data.answers ?? [];
        const hasLocalDraft = journey.friendsSelected.length > 0;
        const retained = (hasLocalDraft ? journey.friendsSelected : draft.map((answer) => answer.questionKey))
          .filter((key) => keys.has(key));
        journey.setFriendsSelected(retained);
        setSelected(retained);
        const kept = Object.fromEntries(
          (hasLocalDraft ? Object.entries(journey.friendsAnswers) : draft.map((answer) => [answer.questionKey, answer.answerText])).filter(([key]) =>
            keys.has(key),
          ),
        );
        journey.setFriendsAnswers(kept);
        setAnswers(kept);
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
    if (
      selected.length !== 3 ||
      selected.some((key) => !catalog.some((q) => q.key === key))
    ) {
      submitting.current = false;
      setBusy(false);
      leave(() => {});
      setError("Choose three available questions.");
      return;
    }
    const owner = friendsOwner(subject, gen);
    const result = await owner.submit(
      () =>
        gen === authGeneration()
          ? submitFriendsAnswers(
              subject,
              selected.map((questionKey) => ({
                questionKey,
                answerText: answers[questionKey] ?? "",
              })),
              () => gen === authGeneration() && owner.snapshot()?.kind !== "ready",
            )
          : Promise.resolve({ error: "Session changed.", status: 409 }),
      async () => {
        const status = await getOnboardingStatus();
        if (status.subject !== subject || !status.data)
          throw new Error(status.error ?? "Could not check status.");
        return status.data.friends.completed || (status.data.friends.pitchRecovery === "queued" ? "queued" : false);
      },
    );
    if (!current()) return;
    if (result.kind === "rejected") {
      submitting.current = false;
      setBusy(false);
      setError(result.error ?? "Could not save answers.");
      return;
    }
    if (result.kind === "ambiguous")
      journey.setFriendsPending(result.error ?? null);
    leave(() => router.replace(friendsSubmissionDestination(result)));
  }
  const backStyle = "inline-flex min-h-12 items-center gap-2 rounded-full lz-primary px-5 text-base font-semibold";
  const current = catalog.find((q) => q.key === selected[step]);
  return (
    <main className="min-h-screen bg-(--fern-800) p-6 text-(--paper-dim)">
      <div className="mx-auto max-w-xl space-y-6 rounded-3xl bg-(--fern-700) p-8">
        {!busy && subject && (step < 0 ? <SecondaryReturn backStyle={backStyle} /> : (
          <button type="button" onClick={back} className={backStyle}><IconChevronLeft size={24} /> Back</button>
        ))}
        <h1 className="text-3xl text-(--sand-300)">Friends questions</h1>
        {error && <div role="alert">{error}</div>}
        {busy ? (
          <p role="status">Setting up your Friends profile...</p>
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
              onClick={advance}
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
              <FormButton
                type="button"
                disabled={!(answers[current.key] ?? "").trim()}
                onClick={() => (step === 2 ? void finish() : advance())}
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
