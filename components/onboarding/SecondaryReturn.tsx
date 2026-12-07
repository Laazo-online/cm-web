"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ReturnLink } from "@/components/ReturnLink";
import { authGeneration } from "@/lib/authLifecycle";
import { getOnboardingStatus } from "@/lib/onboarding";
import { useOnboardingJourney } from "./OnboardingProvider";
export function SecondaryReturn() {
  const pathname=usePathname();
  const journey = useOnboardingJourney();
  const [destination, setDestination] = useState<{page: string; href: string} | null>(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("fromYou") !== "1") return;
    let active = true;
    const gen = authGeneration();
    (async () => {
      const s = await getOnboardingStatus();
      if (
        !active ||
        gen !== authGeneration() ||
        !s.data ||
        !s.subject ||
        !journey.pin(s.subject)
      )
        return;
      const href = pathname.startsWith("/onboarding/friends/")
        ? s.data.onboardingStatus === "completed" && "/matches/profile"
        : s.data.friends.completed && "/friends/account";
      if (href) setDestination({ page: pathname, href });
    })();
    return () => {
      active = false;
    };
  }, [journey, pathname]);
  return destination?.page === pathname ? (
    <div className="fixed right-4 top-4 z-10">
      <ReturnLink
        className="rounded-full bg-(--sand-500) px-4 py-2 text-(--accent-text)"
        href={destination.href}
      >
        Return to You
      </ReturnLink>
    </div>
  ) : null;
}
