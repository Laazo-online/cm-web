"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import {
  getOnboardingStatus,
  resolveOnboardingRoute,
  startMode,
  verifyAvailableAccount,
} from "@/lib/onboarding";
import { FormButton } from "@/components/auth/FormButton";
export default function ChooseMode() {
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
  const [mode, setMode] = useState<"dating" | "friends" | null>(null),
    [error, setError] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [subject, setSubject] = useState<string | null>(null),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const gen = authGeneration();
    (async () => {
      const status = await getOnboardingStatus();
      if (!active || gen !== authGeneration()) return;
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
      const unavailable = await verifyAvailableAccount(status.subject);
      if (!active || gen !== authGeneration()) return;
      if (unavailable) {
        setError(unavailable);
        return;
      }
      if (
        status.data.onboardingStatus === "completed" ||
        status.data.friends.completed ||
        status.data.dating.started ||
        status.data.friends.started ||
        status.data.onboardingStep !== "not_started"
      ) {
        router.replace(resolveOnboardingRoute(status.data));
        return;
      }
      setSubject(status.subject);
    })();
    return () => {
      active = false;
    };
  }, [journey, router, version]);
  async function next() {
    if (!mode || !subject || busy || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError(null);
    const gen = authGeneration();
    const result = await startMode(subject, mode);
    if (!mounted.current || !journey.active || gen !== authGeneration()) return;
    submitting.current = false;
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    router.replace(
      mode === "dating"
        ? "/onboarding/profile-basics"
        : "/onboarding/friends/questions",
    );
  }
  return (
    <main className="grid min-h-dvh place-items-center bg-(--fern-800) p-6 text-(--paper-dim)">
      <div className="w-full max-w-xl space-y-6 rounded-3xl bg-(--fern-700) p-8 text-center">
        <h1 className="text-3xl text-(--sand-300)">Choose how to connect</h1>
        <p>You can enable the other mode later.</p>
        {(["dating", "friends"] as const).map((m) => (
          <label key={m} className="block rounded-xl border p-4">
            <input
              type="radio"
              name="mode"
              disabled={!subject || busy}
              checked={mode === m}
              onChange={() => setMode(m)}
            />{" "}
            {m === "dating"
              ? "Dating - meet potential matches"
              : "Friends - connect with friends"}
          </label>
        ))}
        {error && (
          <div role="alert">
            {error}{" "}
            {!subject && (
              <button
                onClick={() => {
                  setError(null);
                  setVersion((v) => v + 1);
                }}
              >
                Try again
              </button>
            )}
          </div>
        )}
        <FormButton
          type="button"
          disabled={!mode || !subject || busy}
          onClick={next}
        >
          {busy ? "Starting..." : "Continue"}
        </FormButton>
      </div>
    </main>
  );
}
