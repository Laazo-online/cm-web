import { CheckIcon } from "@phosphor-icons/react/dist/ssr/Check";

export function QuestionChoice({ text, selected, disabled, onToggle }: {
  text: string;
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onToggle}
      className="flex min-h-14 w-full items-center justify-between gap-5 px-2 py-4 text-left text-base leading-6 text-(--text) enabled:hover:bg-(--surface-muted) aria-pressed:bg-(--surface-inset) disabled:text-(--text-faint) focus-visible:outline-2 focus-visible:outline-(--focus)"
    >
      <span>{text}</span>
      <span aria-hidden="true" className={`grid size-5 shrink-0 place-items-center rounded-md border ${selected ? "border-(--accent) bg-(--accent) text-(--accent-text)" : "border-(--text-faint)"}`}>
        {selected && <CheckIcon size={14} weight="bold" />}
      </span>
    </button>
  );
}
