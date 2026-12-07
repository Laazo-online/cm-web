"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import "./you.css";

type SheetProps = {
  title: string;
  onClose: () => void;
  busy?: boolean;
  children?: ReactNode;
};

export function YouSheet({ title, onClose, busy, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const heading = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="you-sheet"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget || busy) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) onClose();
      }}
    >
      <div className="you-sheet-core">
        <h2 id={heading}>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function YouConfirmSheet({
  body, confirmLabel, cancelLabel = "Keep things as they are", destructive, onConfirm, children, ...sheet
}: SheetProps & {
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  return (
    <YouSheet {...sheet}>
      <p className={destructive ? "you-delete-description" : undefined}>{body}</p>
      {children}
      <div className="you-confirm-actions">
        <button className="you-pill" disabled={sheet.busy} onClick={sheet.onClose}>
          {cancelLabel}
        </button>
        <button className={destructive ? "you-pill you-danger" : "you-pill"}
          disabled={sheet.busy} onClick={onConfirm}>
          {sheet.busy ? "One moment…" : confirmLabel}
        </button>
      </div>
    </YouSheet>
  );
}
