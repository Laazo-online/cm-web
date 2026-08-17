import type { ReactNode } from "react";

interface AuthCardProps {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}

/** The centered card shell every wizard step renders inside — landing-page fern/sand background, sand-500 headline. */
export function AuthCard({
  eyebrow,
  title,
  subtitle,
  onBack,
  children,
}: AuthCardProps) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 py-16">
      <div className="w-full max-w-110 rounded-[22px] border border-(--border-subtle) bg-(--fern-700) p-[clamp(28px,4vw,44px)]">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="mb-4 text-2xl leading-none text-(--paper-dim) transition-colors hover:text-(--sand-300)"
          >
            &#8249;
          </button>
        )}
        <div className="flex flex-col gap-3">
          {eyebrow && (
            <span
              className="text-xs font-semibold tracking-[0.14em] text-(--sand-400) uppercase"
              style={{ fontFamily: "var(--font-lz-mono)" }}
            >
              {eyebrow}
            </span>
          )}
          <h1
            className="text-[clamp(32px,5vw,40px)] leading-[1.1] tracking-[-0.02em] text-(--sand-300)"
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
