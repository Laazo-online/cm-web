"use client";

import {
  createElement,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";
import { useInView } from "@/hooks/useInView";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

interface RevealProps {
  as?: ElementType;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  /** Stagger delay, in ms, applied once the element enters the viewport. */
  delayMs?: number;
}

/**
 * Fades + rises its children into place the first time they scroll into
 * view. Mirrors the IntersectionObserver reveal used across every section
 * of the landing page design.
 */
export function Reveal({
  as = "div",
  children,
  className,
  style,
  delayMs = 0,
}: RevealProps) {
  const { ref, inView } = useInView<HTMLElement>();
  const prefersReducedMotion = usePrefersReducedMotion();

  const revealStyle: CSSProperties = prefersReducedMotion
    ? { ...style }
    : {
        ...style,
        opacity: inView ? 1 : 0,
        transform: inView ? "none" : "translateY(26px)",
        transition: `opacity 700ms cubic-bezier(0.22,1,0.36,1) ${delayMs}ms, transform 700ms cubic-bezier(0.22,1,0.36,1) ${delayMs}ms`,
      };

  return createElement(
    as,
    { ref: ref as React.Ref<Element>, className, style: revealStyle },
    children,
  );
}
