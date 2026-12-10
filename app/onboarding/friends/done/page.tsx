"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
} from "@/lib/onboarding";

const actionClass = "rounded-full lz-primary px-6 py-4 text-center font-semibold";

export default function FriendsDone() {
  const journey = useOnboardingJourney();
  const router = useRouter();
  const [ready, setReady] = useState(false),
    [error, setError] = useState<string | null>(null),
    [datingReady, setDatingReady] = useState(false),
    [checking, setChecking] = useState(true),
    [version, setVersion] = useState(0);
  useEffect(() => {
    let active = true;
    const gen = authGeneration();
    let subject = journey.subject;
    const previous =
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
      if (result.recovery) {
        router.replace("/friends");
        return;
      }
      if (result.datingReady !== undefined) setDatingReady(result.datingReady);
      setError(result.error);
      if (result.ready && subject) {
        friendsOwner(subject, gen).confirm();
        setReady(true);
      }
      setChecking(false);
    };
    void check();
    return () => {
      active = false;
    };
  }, [journey, router, version]);
  const outcome = journey.subject
    ? friendsOwner(journey.subject, authGeneration()).snapshot()
    : null;
  return (
    <ModeDone
      mode="friends"
      ready={ready}
      title={ready ? undefined : "Your Friends pitch"}
      message={ready ? undefined : "We’re preparing your Friends profile."}
      pendingAction={datingReady ? (
        <ReturnLink href="/matches/profile" className={actionClass}>Back to You</ReturnLink>
      ) : undefined}
    >
      {!checking && !ready && (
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
                  className={actionClass + " inline-flex"}
                  onClick={() => journey.requestFriendsRetry()}
                  href="/onboarding/friends/questions"
                >
                  Edit Friends answers
                </Link>
              </p>
            )}
        </div>
      )}
    </ModeDone>
  );
}
