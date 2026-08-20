"use client";

import type { RevealedPhoto, RevealStatus } from "@/lib/chatApi";

// Presentational only — ChatThread hoists useReveal(matchId, ...) up so its
// socket listeners run for the whole lifetime of the open thread rather
// than just while this modal happens to be mounted, and passes the
// resulting state/handlers down here as props.
export function RevealModal({
  status,
  photos,
  loadingPhotos,
  error,
  requestReveal,
  onClose,
}: {
  status: RevealStatus;
  photos: RevealedPhoto[] | null;
  loadingPhotos: boolean;
  error: string | null;
  requestReveal: () => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm rounded-2xl bg-(--fern-700) p-5">
        <div className="flex items-center justify-between">
          <p
            className="text-base text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-heading)" }}
          >
            Photo reveal
          </p>
          <button type="button" onClick={onClose} className="text-(--paper-dim)">
            ×
          </button>
        </div>

        {status.revealed ? (
          <div className="mt-4 flex gap-2 overflow-x-auto">
            {loadingPhotos && (
              <p className="text-sm text-(--paper-dim)">Loading photos…</p>
            )}
            {error && <p className="text-sm text-(--danger)">{error}</p>}
            {photos?.map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.position}
                src={photo.photoUrl}
                alt="Revealed profile"
                className="h-48 w-36 flex-none rounded-xl object-cover"
              />
            ))}
          </div>
        ) : (
          <div className="mt-4">
            <p
              className="text-sm text-(--paper-dim)"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {status.selfReady
                ? "Waiting for them to reveal too."
                : status.otherReady
                  ? "They're ready to reveal. Reveal your photos too?"
                  : "Reveal photos once you're both ready. This can't be undone."}
            </p>
            <button
              type="button"
              onClick={requestReveal}
              disabled={status.selfReady}
              className="mt-4 w-full rounded-full bg-(--sand-500) py-3 text-sm font-semibold text-(--fern-800) disabled:opacity-40"
              style={{ fontFamily: "var(--font-lz-sans)" }}
            >
              {status.selfReady ? "Waiting…" : "Reveal photos"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
