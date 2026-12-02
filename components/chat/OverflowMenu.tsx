"use client";
import { useEffect, useRef } from "react";
import type { ModerationAction } from "@/lib/threadActions";
export function OverflowMenu({
  onChoose,
  onClose,
  disabled,
}: {
  onChoose: (kind: ModerationAction) => void;
  onClose: () => void;
  disabled: boolean;
}) {
  const menu = useRef<HTMLDivElement>(null),
    close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    menu.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const click = (e: PointerEvent) => {
      if (
        !menu.current?.contains(e.target as Node) &&
        !(
          e.target instanceof Element &&
          e.target.closest('button[aria-label="More options"]')
        )
      )
        close.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
      }
    };
    document.addEventListener("pointerdown", click);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", click);
      document.removeEventListener("keydown", key);
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <div
      ref={menu}
      aria-label="Chat actions"
      className="absolute right-0 top-12 z-20 w-48 rounded-xl border border-(--border-subtle) bg-(--fern-700) p-2 shadow-xl"
    >
      {(["unmatch", "block", "report"] as const).map((kind) => (
        <button
          key={kind}
          disabled={disabled}
          onClick={() => onChoose(kind)}
          className="block w-full rounded-lg px-3 py-3 text-left text-sm text-(--paper-dim) capitalize hover:bg-(--fern-600) disabled:opacity-40"
        >
          {kind === "unmatch"
            ? "Unmatch"
            : kind === "block"
              ? "Block"
              : "Report"}
        </button>
      ))}
      <button
        onClick={onClose}
        className="block w-full px-3 py-2 text-left text-sm text-(--paper-dim)"
      >
        Close actions
      </button>
    </div>
  );
}
