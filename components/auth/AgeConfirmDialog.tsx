interface AgeConfirmDialogProps {
  open: boolean;
  age: number;
  confirming: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

// Same copy for every age, never mentioning 18 or any threshold — matches
// cm-app's AgeConfirmModal. What "Continue" actually does is decided by the
// caller (VerifyAgeStep), based on the age just confirmed.
export function AgeConfirmDialog({
  open,
  age,
  confirming,
  onConfirm,
  onDismiss,
}: AgeConfirmDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-6">
      <div className="w-full max-w-95 rounded-[20px] border border-(--border-subtle) bg-(--fern-700) p-7 text-center">
        <p
          className="text-[20px] text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You are {age} years old.
        </p>
        <p
          className="mt-3 text-[14px] leading-normal text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Think that&rsquo;s a mistake? This can&rsquo;t be changed later.
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirming}
            className="h-12 rounded-full bg-(--sand-500) text-[15px] font-semibold text-(--accent-text) disabled:opacity-40"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {confirming ? "Please wait…" : "Continue"}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            disabled={confirming}
            className="h-12 rounded-full text-[15px] font-medium text-(--paper-dim) disabled:opacity-40"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Recheck
          </button>
        </div>
      </div>
    </div>
  );
}
