"use client";

import { useState, type InputHTMLAttributes } from "react";
import { EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlashIcon } from "@phosphor-icons/react/dist/ssr/EyeSlash";

interface FormInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export function FormInput({
  label,
  id,
  type,
  className = "",
  ...props
}: FormInputProps) {
  const [visible, setVisible] = useState(false);
  const inputId = id ?? label.toLowerCase().replace(/\s+/g, "-");
  const isPassword = type === "password";
  const VisibilityIcon = visible ? EyeSlashIcon : EyeIcon;

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-[13px] font-medium text-(--paper-dim)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {label}
      </label>
      <div className="relative">
        <input
          {...props}
          id={inputId}
          type={isPassword && visible ? "text" : type}
          className={`h-12 w-full rounded-xl border border-(--border-subtle) bg-(--fern-800) pl-4 text-[15px] text-(--sand-300) outline-none transition-colors placeholder:text-(--smoke) focus:border-(--sand-500) ${isPassword ? "pr-14" : "pr-4"} ${className}`}
          style={{ fontFamily: "var(--font-lz-sans)" }}
        />
        {isPassword && (
          <button
            type="button"
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-controls={inputId}
            disabled={props.disabled}
            onClick={() => setVisible(current => !current)}
            className="absolute inset-y-0 right-1 my-auto grid size-11 place-items-center rounded-lg text-(--text-muted) hover:text-(--accent)"
          >
            <VisibilityIcon size={20} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
