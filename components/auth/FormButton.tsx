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
      className={`h-13.5 w-full rounded-full lz-primary text-[16px] font-semibold transition-[transform,background-color] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
      style={{ fontFamily: "var(--font-lz-sans)" }}
      {...props}
    >
      {children}
    </button>
  );
}
