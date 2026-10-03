import type { ButtonHTMLAttributes } from "react";

interface FormButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
}

export function FormButton({
  loading = false,
  disabled,
  children,
  className = "",
  ...props
}: FormButtonProps) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className={`h-13.5 w-full rounded-full bg-(--sand-500) text-[16px] font-semibold text-(--accent-text) transition-[transform,background-color] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-40 enabled:hover:bg-(--sand-400) enabled:active:scale-[0.98] ${className}`}
      style={{ fontFamily: "var(--font-lz-sans)" }}
      {...props}
    >
      {children}
    </button>
  );
}
