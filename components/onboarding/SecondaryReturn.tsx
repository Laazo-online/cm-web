"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { authGeneration } from "@/lib/authLifecycle";
import { getOnboardingStatus } from "@/lib/onboarding";
import { useOnboardingJourney } from "./OnboardingProvider";
export function SecondaryReturn() {
  const pathname=usePathname();
  const journey = useOnboardingJourney();
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => {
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
      setPath(
        s.data.onboardingStatus === "completed"
          ? "/matches"
          : s.data.friends.completed
            ? "/friends"
            : null,
      );
    })();
    return () => {
      active = false;
    };
  }, [journey]);
  return path && !pathname.startsWith("/onboarding/retake/") ? (
    <div className="fixed right-4 top-4 z-10">
      <Link
        className="rounded-full bg-(--sand-500) px-4 py-2 text-(--accent-text)"
        href={path}
      >
        Return to {path === "/friends" ? "Friends" : "Dating"}
      </Link>
    </div>
  ) : null;
}
