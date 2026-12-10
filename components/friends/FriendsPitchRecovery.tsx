"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ReturnLink } from "@/components/ReturnLink";
import { authGeneration } from "@/lib/authLifecycle";
import { getOnboardingStatus, type FriendsPitchRecovery as Recovery } from "@/lib/onboarding";

const CHECK_INTERVAL_MS = 10_000;
const actionClass = "rounded-full lz-primary px-5 py-3 text-sm font-semibold";

export function FriendsPitchRecovery({
  subject,
  initialRecovery,
  datingReady,
}: {
  subject: string;
  initialRecovery: Recovery;
  datingReady: boolean;
}) {
  const router = useRouter();
  const path = usePathname();
  const [recovery, setRecovery] = useState(initialRecovery);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (path !== "/friends") {
      router.replace("/friends");
      return;
    }
    let cancelled = false;
    let queued = initialRecovery === "queued";
    let timer: ReturnType<typeof setTimeout>;
    const generation = authGeneration();
    const current = () => !cancelled && generation === authGeneration();
    async function check() {
      if (!current()) return;
      const result = await getOnboardingStatus();
      if (!current()) return;
      if (result.subject && result.subject !== subject) {
        setError("Your session changed. Refresh Friends to continue.");
        return;
      }
      if (result.data && result.subject === subject) {
        const friends = result.data.friends;
        if (friends.completed) {
          router.refresh();
        } else if (friends.pitchRecovery === "unavailable") {
          setRecovery("unavailable");
          return;
        } else if (friends.pitchRecovery === "queued") {
          queued = true;
          setRecovery("queued");
        } else if (!friends.pitchRecovery) {
          router.replace("/onboarding/friends/questions");
          return;
        }
      }
      if (queued) timer = setTimeout(check, CHECK_INTERVAL_MS);
    }
    void check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [initialRecovery, path, router, subject]);

  const unavailable = recovery === "unavailable";
  const reviewHref = datingReady
    ? "/onboarding/friends/questions?recover=1&fromYou=1"
    : "/onboarding/friends/questions?recover=1";
  return (
    <main className="min-h-dvh bg-(--fern-800) px-6 py-8 text-(--paper-dim)">
      <div className="mx-auto flex max-w-xl flex-col gap-8">
        <h1 className="text-4xl text-(--text) [font-family:var(--font-lz-heading)]">Friends.</h1>
        <section className="rounded-3xl bg-(--fern-700) p-6 sm:p-8" aria-labelledby="friends-pitch-title">
          <div role={error ? "alert" : "status"}>
            <h2 id="friends-pitch-title" className="text-2xl text-(--text)">
              {error ? "Could not check your profile" : unavailable ? "Your Friends pitch needs attention" : "We’re preparing your Friends profile."}
            </h2>
            <p className="mt-3 text-base text-(--text-muted)">
              {error ?? (unavailable
                ? "We couldn’t prepare your pitch. Review your answers and submit again."
                : "We’ll retry your pitch automatically. You can come back later.")}
            </p>
          </div>
          {(unavailable || datingReady) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {unavailable && <Link replace href={reviewHref} className={actionClass}>Review answers</Link>}
              {datingReady && <ReturnLink href="/matches/profile" className={actionClass}>Back to You</ReturnLink>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
