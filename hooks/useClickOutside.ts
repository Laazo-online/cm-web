"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Calls `onOutside` on a pointer-down outside `ref`'s element. Only listens
 * while `active` is true. `onOutside` doesn't need to be memoized — the
 * latest callback is always used without re-subscribing the listener.
 */
export function useClickOutside<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onOutside: () => void,
  active: boolean,
) {
  const onOutsideRef = useRef(onOutside);

  useEffect(() => {
    onOutsideRef.current = onOutside;
  });

  useEffect(() => {
    if (!active) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onOutsideRef.current();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [ref, active]);
}
