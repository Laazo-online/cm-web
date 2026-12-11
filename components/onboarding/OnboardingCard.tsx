import type { ReactNode } from "react";
import { IconChevronLeft } from "@/components/icons";

export type OnboardingStepName = "profile-basics" | "open-questions" | "trait-questions" | "photos";

const STEPS: { name: OnboardingStepName; label: string }[] = [
  { name: "profile-basics", label: "Basics" },
  { name: "open-questions", label: "Questions" },
  { name: "trait-questions", label: "Quick questions" },
  { name: "photos", label: "Photos" },
];

interface OnboardingCardProps {
  step?: OnboardingStepName;
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}

/**
 * The centered shell every onboarding step renders inside — same fern/sand
 * palette as AuthCard, but wider (onboarding's content is richer: chip
 * rows, a range slider, a 3-photo grid) and carries a persistent step
 * progress bar, which auth doesn't need since it branches (login vs.
 * signup vs. reset) rather than running through a fixed sequence.
 */
export function OnboardingCard({
  step,
  title,
  subtitle,
  onBack,
  children,
}: OnboardingCardProps) {
  const currentIndex = STEPS.findIndex((s) => s.name === step);

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 py-16">
      <div className="w-full max-w-170 rounded-[22px] border border-(--border-subtle) bg-(--fern-700) p-[clamp(28px,4vw,48px)]">
        {step && <ol
          className="mb-8 flex items-center gap-3"
          aria-label="Onboarding progress"
        >
          {STEPS.map((s, index) => (
            <li key={s.name} className="flex flex-1 items-center gap-3">
              <div className="flex flex-1 flex-col gap-2">
                <div
                  className={`h-1.5 rounded-full transition-colors ${
                    index <= currentIndex
                      ? "bg-(--sand-500)"
                      : "bg-(--fern-600)"
                  }`}
                />
                <span
                  className={`hidden text-[11px] font-semibold tracking-[0.1em] uppercase sm:block ${
                    index <= currentIndex
                      ? "text-(--sand-400)"
                      : "text-(--smoke)"
                  }`}
                  style={{ fontFamily: "var(--font-lz-mono)" }}
                >
                  {s.label}
                </span>
              </div>
            </li>
          ))}
        </ol>}

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="mb-4 grid size-11 place-items-center rounded-full border border-(--border-subtle) text-(--text) transition-colors hover:bg-(--surface-muted) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus)"
          >
            <IconChevronLeft size={22} />
          </button>
        )}

        <div className="flex flex-col gap-3">
          <h1
            className="text-[clamp(28px,4.5vw,36px)] leading-[1.15] tracking-[-0.02em] text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-heading)" }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              className="text-[15px] leading-normal text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {subtitle}
            </p>
          )}
        </div>

        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}
