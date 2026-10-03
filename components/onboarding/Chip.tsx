interface ChipProps {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

/** A selectable pill — the desktop-form equivalent of cm-app's full-width
 * stacked selection cards, used for gender / looking-for / open-question
 * picking. Rendered in a wrapping flex row by the caller. */
export function Chip({
  selected,
  disabled = false,
  onClick,
  children,
}: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`rounded-full border px-5 py-2.5 text-[14px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        selected
          ? "border-(--sand-500) bg-(--sand-500) text-(--accent-text)"
          : "border-(--border-strong) bg-transparent text-(--paper-dim) hover:border-(--sand-400) hover:text-(--sand-300)"
      }`}
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      {children}
    </button>
  );
}
