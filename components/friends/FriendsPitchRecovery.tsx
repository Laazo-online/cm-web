"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ReturnLink } from "@/components/ReturnLink";
import { authGeneration } from "@/lib/authLifecycle";
import { getOnboardingStatus, type FriendsPitchRecovery as Recovery } from "@/lib/onboarding";

const CHECK_INTERVAL_MS = 20 * 60 * 1000;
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
    let checking = false;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const generation = authGeneration();
    const current = () => !cancelled && generation === authGeneration();
    async function check() {
      if (!current() || checking || stopped || document.visibilityState !== "visible") return;
      checking = true;
      try {
        const result = await getOnboardingStatus();
        if (!current()) return;
        if (result.subject && result.subject !== subject) {
          stopped = true;
          setError("Your session changed. Refresh Friends to continue.");
          return;
        }
        if (result.data && result.subject === subject) {
          const friends = result.data.friends;
          if (friends.completed) {
            router.refresh();
          } else if (friends.pitchRecovery === "unavailable") {
            stopped = true;
            setRecovery("unavailable");
          } else if (friends.pitchRecovery === "queued") {
            queued = true;
            setRecovery("queued");
          } else {
            stopped = true;
            router.replace("/onboarding/friends/questions");
          }
        }
      } finally {
        checking = false;
        if (current() && queued && !stopped && document.visibilityState === "visible") {
          timer = setTimeout(check, CHECK_INTERVAL_MS);
        }
      }
    }
    function onVisibilityChange() {
      clearTimeout(timer);
      if (document.visibilityState === "visible") void check();
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    onVisibilityChange();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [initialRecovery, path, router, subject]);

  const unavailable = recovery === "unavailable";
  const reviewHref = datingReady
    ? "/onboarding/friends/questions?recover=1&fromYou=1"
    : "/onboarding/friends/questions?recover=1";
  return (
    <main className="min-h-dvh bg-(--fern-800) px-6 py-8 text-(--paper-dim)">
      <div className="mx-auto flex min-h-[85dvh] max-w-xl flex-col gap-8">
        <h1 className="text-4xl text-(--text) [font-family:var(--font-lz-heading)]">Friends.</h1>
        <section className="my-auto rounded-3xl bg-(--fern-700) p-6 text-center sm:p-8" aria-labelledby="friends-pitch-title">
          <div role={error ? "alert" : "status"}>
            <h2 id="friends-pitch-title" className="text-2xl text-(--text)">
              {error ? "Could not check your profile" : unavailable ? "Let’s try your Friends pitch again" : "We’re preparing your Friends profile."}
            </h2>
            <p className="mt-3 text-base text-(--text-muted)">
              {error ?? (unavailable
                ? "We couldn’t prepare your pitch. Review your answers and submit again."
                : "We’ll retry your pitch automatically. You can come back later.")}
            </p>
          </div>
          {(unavailable || datingReady) && (
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {unavailable && <Link replace href={reviewHref} className={actionClass}>Edit Friends answers</Link>}
              {datingReady && <ReturnLink href="/matches/profile" className={actionClass}>Back to You</ReturnLink>}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
