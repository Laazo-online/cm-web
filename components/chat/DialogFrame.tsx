"use client";
import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";

export function DialogFrame({
  title,
  children,
  onClose,
  fallbackFocus,
  hideTitle = false,
  footer,
}: {
  title: string;
  footer?: ReactNode;
  hideTitle?: boolean;
  children: ReactNode;
  onClose: () => void;
  fallbackFocus?: RefObject<HTMLElement | null>;
}) {
  const id = useId(),
    panel = useRef<HTMLDivElement>(null),
    close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const fallback = fallbackFocus?.current;
    const frame = requestAnimationFrame(() =>
      panel.current
        ?.querySelector<HTMLElement>('button,input,textarea,[tabindex="0"]')
        ?.focus(),
    );
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close.current();
        return;
      }
      if (event.key !== "Tab") return;
      const nodes = [
        ...(panel.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href],[tabindex="0"]',
        ) ?? []),
      ].filter((node) => node.getClientRects().length > 0);
      const first = nodes[0],
        last = nodes.at(-1);
      if (!first) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !panel.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !panel.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", key, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", key, true);
      if (previous?.isConnected) previous.focus();
      else if (fallback?.isConnected) fallback.focus();
    };
  }, [title, fallbackFocus]);
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={footer ? "relative flex max-h-[calc(100dvh-2rem)] min-h-[min(260px,80dvh)] w-full max-w-[420px] flex-col rounded-[32px] border border-(--hairline-strong) bg-(--surface-elevated) px-[26px] pt-[44px] pb-[26px] text-(--paper-dim) shadow-2xl" : "max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-(--border-subtle) bg-(--fern-700) p-5 text-(--paper-dim)"}
      >
        <div className={footer ? "absolute top-2 right-2" : "mb-4 flex items-center justify-between gap-4"}>
          <h2 id={id} className={hideTitle ? "sr-only" : "text-xl text-(--sand-300)"}>
            {title}
          </h2>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="ml-auto rounded-lg px-3 py-2"
          >
            {footer ? <span aria-hidden="true" className="text-[22px] leading-none">&times;</span> : "Close"}
          </button>
        </div>
        {footer ? <>
          <div className="min-h-0 overflow-y-auto">{children}</div>
          <div className="mt-1 shrink-0 border-t border-(--hairline) pt-2.5">{footer}</div>
        </> : children}
      </div>
    </div>
  );
}
