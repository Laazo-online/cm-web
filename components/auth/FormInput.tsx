import type { InputHTMLAttributes } from "react";

interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function FormInput({
  label,
  id,
  className = "",
  ...props
}: FormInputProps) {
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-[13px] font-medium text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {label}
      </label>
      <input
        id={inputId}
        className={`h-12 rounded-xl border border-(--border-subtle) bg-(--fern-800) px-4 text-[15px] text-(--sand-300) outline-none transition-colors placeholder:text-(--smoke) focus:border-(--sand-500) ${className}`}
        style={{ fontFamily: "var(--font-lz-sans)" }}
        {...props}
      />
    </div>
  );
}
