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
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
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
    <main>
      <OnboardingCard title="Choose how to connect" subtitle="You can enable the other mode later.">
        <div className="flex flex-col gap-6">
          <fieldset className="grid gap-3">
            <legend className="sr-only">Connection mode</legend>
            {(["dating", "friends"] as const).map((m) => (
              <label key={m} className="grid cursor-pointer gap-1 rounded-[22px] border border-(--border-subtle) bg-(--surface-inset) p-[18px] text-left transition-colors has-checked:border-(--focus) has-checked:bg-(--accent)/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus) has-disabled:cursor-default">
                <input
                  className="peer sr-only"
                  type="radio"
                  name="mode"
                  disabled={!subject || busy}
                  checked={mode === m}
                  onChange={() => setMode(m)}
                />
                <span className="text-lg text-(--text) peer-checked:font-semibold">{m === "dating" ? "Dating" : "Friends"}</span>
                <span className="text-sm text-(--text-muted)">{m === "dating"
                  ? "Anonymous matches, one conversation at a time."
                  : "Meet people to hang out with."}</span>
              </label>
            ))}
          </fieldset>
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
      </OnboardingCard>
    </main>
  );
}
