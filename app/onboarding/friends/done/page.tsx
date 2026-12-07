"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import { checkFriendsDone } from "@/lib/friendsDone";
import { friendsOwner } from "@/lib/friendsSubmission";
import { getOnboardingStatus, verifyAvailableAccount } from "@/lib/onboarding";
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
      let subject = journey.subject;
      const previous =
        version === 0 && subject ? friendsOwner(subject, gen).snapshot() : null;
      const result = await checkFriendsDone(
        previous,
        async () => {
          const status = await getOnboardingStatus();
          if (!active || !journey.active || gen !== authGeneration())
            throw new Error("Session changed.");
          if (status.error || !status.data)
            throw new Error(status.error ?? "Could not check your profile.");
          if (!status.subject || !journey.pin(status.subject))
            throw new Error("Your session changed. Please restart onboarding.");
          subject = status.subject;
          return { completed: status.data.friends.completed };
        },
        async () =>
          subject
            ? verifyAvailableAccount(subject)
            : "Could not verify your account.",
      );
      if (!active || !journey.active || gen !== authGeneration()) return;
      if (result.ready && subject) {
        friendsOwner(subject, gen).confirm();
        setReady(true);
      } else setError(result.error);
      setChecking(false);
    })();
    return () => {
      active = false;
    };
  }, [journey, version]);
  const outcome = journey.subject
    ? friendsOwner(journey.subject, authGeneration()).snapshot()
    : null;
  return (
    <main className="min-h-screen bg-(--fern-800) p-8 text-(--paper-dim)">
      <div className="mx-auto max-w-xl space-y-5">
        <h1 className="text-3xl text-(--sand-300)">Friends profile</h1>
        {checking ? (
          <p role="status">Checking your profile...</p>
        ) : ready ? (
          <>
            <p>Your Friends profile is ready.</p>
            <Link replace href="/friends">Continue to Friends</Link>
          </>
        ) : (
          <>
            <p role="alert">
              {journey.friendsError && <>{journey.friendsError} </>}
              {error}
            </p>
            <button
              onClick={() => {
                setChecking(true);
                setError(null);
                setVersion((v) => v + 1);
              }}
            >
              Check again
            </button>
            {outcome?.kind !== "acknowledged" && (
              <p>
                <Link
                  onClick={() => journey.requestFriendsRetry()}
                  href="/onboarding/friends/questions"
                >
                  Return to answers
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
