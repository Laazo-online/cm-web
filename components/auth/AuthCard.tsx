import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import type { ReactNode } from "react";

interface AuthCardProps {
  actions?: ReactNode;
  backHref?: string;
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  children: ReactNode;
}

/** The centered card shell every wizard step renders inside — landing-page fern/sand background, sand-500 headline. */
export function AuthCard({
  actions,
  backHref,
  eyebrow,
  title,
  subtitle,
  onBack,
  children,
}: AuthCardProps) {
  const backStyle = "inline-flex min-h-11 items-center gap-2 rounded-full border border-(--hairline-strong) px-3.5 text-sm font-medium text-(--text) transition-colors hover:bg-(--surface-muted)";
  const backLabel = <><ArrowLeftIcon size={18} aria-hidden />Back</>;
  return (
    <main className="flex min-h-dvh items-center justify-center bg-(--bg) px-3 py-5 sm:px-6">
      <div className="w-full max-w-[34rem] rounded-[24px] border border-(--hairline) bg-(--surface) p-5 sm:p-8">
        {(backHref || onBack || actions) && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            {backHref && <a href={backHref} className={backStyle}>{backLabel}</a>}
            {onBack && <button type="button" onClick={onBack} className={backStyle}>{backLabel}</button>}
            {actions}
          </div>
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
            className="whitespace-pre-line text-[40px] leading-[1.1] tracking-[-0.02em] text-(--sand-300)"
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
        <div className="mt-6 flex flex-col">{children}</div>
      </div>
    </main>
  );
}
