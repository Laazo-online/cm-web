"use client";
import type { ThreadActionState } from "@/lib/threadActions";
import { DialogFrame } from "./DialogFrame";

export function RevealModal({
  state,
  onClose,
  onConsent,
  onRefresh,
  onRefreshPhotos,
  onImageError,
  canSend,
}: {
  state: ThreadActionState;
  onClose: () => void;
  onConsent: () => void;
  onRefresh: () => void;
  onRefreshPhotos: () => void;
  onImageError: (url: string) => void;
  canSend: boolean;
}) {
  const status = state.status,
    waiting = state.busy === "consent";
  return (
    <DialogFrame title="Photo reveal" onClose={onClose}>
      {state.statusError && (
        <p role="alert" className="mb-3">
          {state.statusError}
        </p>
      )}
      {!status ? (
        <p role="status">
          {state.checkingStatus
            ? "Checking reveal status…"
            : "Reveal status is unavailable."}
        </p>
      ) : status.revealed ? (
        <div className="space-y-4">
          <p>Both of you agreed to reveal photos.</p>
          {state.loadingPhotos && <p role="status">Loading photos…</p>}
          {state.photoError && <p role="alert">{state.photoError}</p>}
          {state.photos?.length === 0 && <p>No photos available.</p>}
          <div
            role="group"
            aria-label="Revealed photos"
            tabIndex={0}
            className="flex gap-3 overflow-x-auto focus-visible:outline-2"
          >
            {state.photos?.map((photo) => (
              // Signed private media bypasses the shared image optimizer cache.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.position + photo.photoUrl}
                src={photo.photoUrl}
                referrerPolicy="no-referrer"
                alt={"Revealed profile photo " + photo.position}
                onError={() => onImageError(photo.photoUrl)}
                className="h-60 w-44 flex-none rounded-xl object-cover"
              />
            ))}
          </div>
          <button
            className="rounded-full border border-(--border-subtle) px-5 py-3 disabled:opacity-40"
            disabled={state.loadingPhotos}
            onClick={onRefreshPhotos}
          >
            Refresh photos
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <p>
            {status.selfReady
              ? "Your consent is confirmed. Waiting for them to reveal too."
              : status.otherReady
                ? "They're ready to reveal. Reveal your photos too?"
                : "Reveal photos once you're both ready. Consent cannot be withdrawn."}
          </p>
          {waiting && (
            <p role="status">Checking whether your consent was saved…</p>
          )}
          {state.actionError && <p role="alert">{state.actionError}</p>}
          <button
            className="w-full rounded-full bg-(--sand-500) px-5 py-3 text-(--fern-800) disabled:opacity-40"
            disabled={
              !canSend ||
              !!state.busy ||
              status.selfReady ||
              !!state.statusError ||
              (!!state.uncertain && !state.retryAllowed)
            }
            onClick={onConsent}
          >
            {status.selfReady
              ? "Waiting for them"
              : waiting
                ? "Confirming consent…"
                : state.uncertain === "consent"
                  ? "Send consent again"
                  : "Reveal photos"}
          </button>
        </div>
      )}
      <button
        className="mt-4 underline disabled:opacity-40"
        disabled={state.checkingStatus}
        onClick={onRefresh}
      >
        {state.checkingStatus ? "Checking status…" : "Refresh reveal status"}
      </button>
    </DialogFrame>
  );
}
