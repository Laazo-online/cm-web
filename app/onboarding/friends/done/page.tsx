"use client";
import { useEffect, useState } from "react";
import { ModeDone } from "@/components/onboarding/ModeDone";
import { ReturnLink } from "@/components/ReturnLink";
import Link from "next/link";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { authGeneration } from "@/lib/authLifecycle";
import { checkFriendsDone } from "@/lib/friendsDone";
import { friendsOwner } from "@/lib/friendsSubmission";
import {
  getOnboardingStatus,
  verifyAvailableAccount,
  type FriendsPitchRecovery,
} from "@/lib/onboarding";

const RETRY_STATUS_INTERVAL_MS = 10000;
const actionClass = "rounded-full lz-primary px-6 py-4 text-center font-semibold";

export default function FriendsDone() {
  const journey = useOnboardingJourney();
  const [ready, setReady] = useState(false),
    [error, setError] = useState<string | null>(null),
    [recovery, setRecovery] = useState<FriendsPitchRecovery | null>(null),
    [datingReady, setDatingReady] = useState(false),
    [checking, setChecking] = useState(true),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const gen = authGeneration();
    let subject = journey.subject;
    let previous =
      version === 0 && subject ? friendsOwner(subject, gen).snapshot() : null;
    const current = () => active && journey.active && gen === authGeneration();
    const check = async () => {
      if (!current()) return;
      const result = await checkFriendsDone(
        previous,
        async () => {
          const status = await getOnboardingStatus();
          if (!current()) throw new Error("Session changed.");
          if (status.error || !status.data)
            throw new Error(status.error ?? "Could not check your profile.");
          if (!status.subject || !journey.pin(status.subject))
            throw new Error("Your session changed. Please restart onboarding.");
          subject = status.subject;
          return {
            ...status.data.friends,
            datingReady: status.data.onboardingStatus === "completed",
          };
        },
        async () =>
          subject
            ? verifyAvailableAccount(subject)
            : "Could not verify your account.",
      );
      if (!current()) return;
      setRecovery(result.recovery ?? null);
      if (result.datingReady !== undefined) setDatingReady(result.datingReady);
      setError(result.error);
      if (result.ready && subject) {
        friendsOwner(subject, gen).confirm();
        setReady(true);
      } else if (result.recovery === "queued") {
        previous = { kind: "queued" };
        timer = setTimeout(check, RETRY_STATUS_INTERVAL_MS);
      }
      setChecking(false);
    };
    void check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [journey, version]);
  const outcome = journey.subject
    ? friendsOwner(journey.subject, authGeneration()).snapshot()
    : null;
  const message = ready
    ? undefined
    : recovery === "queued"
      ? "We’ll retry your pitch automatically. You can come back later."
      : recovery === "unavailable"
        ? "We couldn’t prepare your pitch. Review your answers and submit again."
        : "We’re preparing your Friends profile.";
  const recoveryHref = datingReady
    ? "/onboarding/friends/questions?recover=1&fromYou=1"
    : "/onboarding/friends/questions?recover=1";
  return (
    <ModeDone
      mode="friends"
      ready={ready}
      title={ready ? undefined : "Your Friends pitch"}
      message={message}
      pendingAction={recovery === "unavailable" ? (
        <Link replace href={recoveryHref} className={actionClass}>
          Review answers
        </Link>
      ) : datingReady ? (
        <ReturnLink href="/matches/profile" className={actionClass}>Back to You</ReturnLink>
      ) : undefined}
    >
      {!checking && !ready && !recovery && (
        <div className="mt-6 space-y-4">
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
        </div>
      )}
    </ModeDone>
  );
}
