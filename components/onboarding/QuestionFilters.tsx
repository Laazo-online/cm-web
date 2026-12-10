import type { OpenQuestion } from "@/lib/onboarding";

export function QuestionFilters({ questions, value, onChange }: {
  questions: OpenQuestion[];
  value: string | null;
  onChange: (category: string | null) => void;
}) {
  const categories = [...new Set(questions.flatMap(q => q.category ? [q.category] : []))];
  if (!categories.length) return null;
  return <div role="group" aria-label="Question categories" className="mb-3 flex flex-wrap gap-2.5">
    {[null, ...categories].map(label => <button key={label ?? "all"} type="button"
      aria-pressed={value === label} onClick={() => onChange(label)}
      className="rounded-full border border-(--border-subtle) px-4 py-2 text-sm font-semibold aria-pressed:border-(--accent) aria-pressed:bg-(--accent) aria-pressed:text-(--accent-text)">
      {label ?? "All questions"}
    </button>)}
  </div>;
}
