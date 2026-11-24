"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import { getOnboardingStatus } from "@/lib/onboarding";
export default function FriendsDone() {
  const journey = useOnboardingJourney();
  const [ready, setReady] = useState(false),
    [error, setError] = useState<string | null>(null),
    [checking, setChecking] = useState(true),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const gen = authGeneration();
    (async () => {
      const status = await getOnboardingStatus();
      if (!active || !journey.active || gen !== authGeneration()) return;
      if (!status.subject || !journey.pin(status.subject))
        setError("Your session changed. Please restart onboarding.");
      else if (status.error || !status.data)
        setError(status.error ?? "Could not check your profile.");
      else if (status.data.friends.completed) setReady(true);
      else setError("Your Friends profile is still being prepared.");
      setChecking(false);
    })();
    return () => {
      active = false;
    };
  }, [journey, version]);
  return (
    <main className="min-h-screen bg-(--fern-800) p-8 text-(--paper-dim)">
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="text-3xl text-(--sand-300)">Friends profile</h1>
        {checking ? (
          <p>Checking your profile...</p>
        ) : ready ? (
          <>
            <p>Your Friends profile is ready.</p>
            <Link href="/friends">Continue to Friends</Link>
          </>
        ) : (
          <>
            <p role="alert">{journey.friendsError && <>{journey.friendsError} </>}{error}</p>
            <button
              onClick={() => {
                setChecking(true);
                setError(null);
                setVersion((v) => v + 1);
              }}
            >
              Check again
            </button>
            <p>
              <Link href="/onboarding/friends/questions">
                Return to answers
              </Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}
