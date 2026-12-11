import type { ComponentPropsWithoutRef } from "react";

export function AnswerBox(props: ComponentPropsWithoutRef<"textarea">) {
  return (
    <textarea
      rows={5}
      placeholder="Take your time…"
      className="w-full rounded-xl border border-(--border-subtle) bg-(--fern-800) p-4 text-[15px] leading-normal text-(--sand-300) outline-none focus:border-(--sand-500)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
      {...props}
    />
  );
}
