interface ErrorBannerProps {
  message: string | null;
  onDismiss: () => void;
}

export function ErrorBanner({ message, onDismiss }: ErrorBannerProps) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-(--danger) bg-(--danger-bg) px-4 py-3 text-[14px] text-(--sand-300)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="shrink-0 text-(--paper-dim) hover:text-(--sand-300)"
      >
        &#215;
      </button>
    </div>
  );
}
