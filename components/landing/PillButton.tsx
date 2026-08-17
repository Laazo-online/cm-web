import Link from "next/link";
import type { ReactNode } from "react";
import {
  pillButtonClassName,
  type PillButtonSize,
  type PillButtonVariant,
} from "./pillButtonStyles";

interface PillButtonProps {
  href: string;
  variant?: PillButtonVariant;
  size?: PillButtonSize;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** The pill-shaped CTA link used in the nav and anywhere else a CTA goes straight to a destination. */
export function PillButton({
  href,
  variant = "sand",
  size = "sm",
  icon,
  children,
  className = "",
}: PillButtonProps) {
  return (
    <Link
      href={href}
      className={pillButtonClassName(variant, size, className)}
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      {icon}
      {children}
    </Link>
  );
}
