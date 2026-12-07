"use client";

import { useId, useState, type ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr/CaretDown";

export function ConversationListHeading({ children }: { children: ReactNode }) {
  return (
    <header className="mx-auto w-full max-w-[620px] shrink-0 px-5 pt-5">
      <h1 className="border-b border-(--border-strong) pb-4 text-[36px] leading-10 tracking-[-1px] [font-family:var(--font-lz-heading)] text-(--text)">
        {children}
      </h1>
    </header>
  );
}

export function ConversationListSection({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: ReactNode;
}) {
  const contentId = useId();
  const [expanded, setExpanded] = useState(true);

  return (
    <section aria-label={label}>
      <h2 className="px-5">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded((open) => !open)}
          className="flex min-h-10 w-full items-center gap-2.5 rounded-md text-(--text-muted) hover:text-(--text) focus-visible:outline-2 focus-visible:outline-(--focus)"
        >
          <span className="font-mono text-[11px] tracking-[0.14em] uppercase">
            {label}
          </span>
          <span className="min-w-6 rounded-full bg-(--surface) px-2 py-0.5 text-center text-xs font-semibold text-(--text)">
            {count}
          </span>
          <CaretDownIcon
            size={16}
            aria-hidden="true"
            className={`ml-auto motion-safe:transition-transform ${expanded ? "" : "-rotate-90"}`}
          />
        </button>
      </h2>
      <div id={contentId} className="mt-2" hidden={!expanded}>
        {children}
      </div>
    </section>
  );
}
