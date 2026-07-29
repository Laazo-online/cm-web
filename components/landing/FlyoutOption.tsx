import Link from "next/link";
import type { ReactNode } from "react";

interface FlyoutOptionProps {
  href: string;
  icon: ReactNode;
  children: ReactNode;
}

/** A single row inside the "start chatting" flyout panel. */
export function FlyoutOption({ href, icon, children }: FlyoutOptionProps) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-[12px] px-3 py-[10px] text-[14px] font-medium text-(--sand-300) transition-colors hover:bg-(--fern-600)"
      style={{ fontFamily: "var(--font-lz-sans)" }}
    >
      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-(--fern-600) text-(--sand-300)">
        {icon}
      </span>
      {children}
    </Link>
  );
}
