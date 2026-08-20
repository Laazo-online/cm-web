export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-(--fern-700) p-5">
        <p
          className="text-base text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          {title}
        </p>
        <p
          className="mt-2 text-sm text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {body}
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="text-sm text-(--paper-dim)">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="text-sm font-semibold text-(--danger)"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
