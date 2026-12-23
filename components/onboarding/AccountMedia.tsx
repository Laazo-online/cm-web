"use client";
/* eslint-disable @next/next/no-img-element -- Signed own photos must bypass the shared image optimizer cache. */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { authGeneration } from "@/lib/authLifecycle";
import { useAccountGeneration } from "@/hooks/useAccountGeneration";
import { getOwnPhotos, replaceOwnPhoto } from "@/lib/profileMedia";
import {
  getCachedYouPhotos,
  getYouPhotosRefreshTime,
  loadYouPhotos,
  subscribeYouCache,
} from "@/lib/youCache";
import {
  retakeOwner,
  type RetakeMode,
  type RetakeSnapshot,
} from "@/lib/retakeState";
import { LockIcon } from "@phosphor-icons/react/dist/ssr/Lock";
import { YouConfirmSheet } from "./YouSheet";
import { PhotoCropModal } from "./PhotoCropModal";
const button =
  "rounded-full border border-(--border-subtle) px-4 py-2 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";
export function retakeMessage(state: RetakeSnapshot, mode: RetakeMode) {
  const name = mode === "dating" ? "Dating pitch" : "Friends questions";
  if (state.kind === "pending") return `Updating your ${name}...`;
  if (state.kind === "saved") return `Your ${name} ${mode === "dating" ? "was" : "were"} updated.`;
  if (state.kind === "uncertain")
    return "The update could not be confirmed. Your current mode remains available. Wait before retrying.";
  if (state.kind === "failed")
    return (
      state.error ?? "Your update failed. Your current mode remains available."
    );
  return "Fresh answers update your pitch for future matches. Existing conversations stay available.";
}
export function RetakeTile({
  subject,
  mode,
  origin,
  busy,
}: {
  subject: string;
  mode: RetakeMode;
  origin: RetakeMode;
  busy: boolean;
}) {
  const router = useRouter();
  const [owner] = useState(() => retakeOwner(subject, authGeneration(), mode));
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.serverSnapshot,
  );
  const [confirm, setConfirm] = useState(false);
  const open = () => router.push(`/onboarding/retake/${mode}?from=${origin}`);
  const updating = state.kind === "pending" || state.kind === "uncertain";
  return (
    <section className="you-section">
      <h2>{mode === "dating" ? "Personality" : "Friends"}</h2>
      <div className="space-y-3">
        <h3>
          {mode === "dating"
            ? "Your Dating pitch"
            : "Your friends questions"}
        </h3>
        <p>
          {mode === "dating"
            ? "Introduce yourself to your matches in your own words."
            : "Your answers shape who you match with as friends. Retake them any time your answers no longer feel like you."}
        </p>
        {state.kind !== "idle" && (
          <p role="status">{retakeMessage(state, mode)}</p>
        )}
        <button
          disabled={busy}
          className={button}
          onClick={updating ? open : () => setConfirm(true)}
        >
          {updating ? "View update" : mode === "dating" ? "Edit pitch" : "Retake questions"}
        </button>
      </div>
      {confirm && (
        <YouConfirmSheet
          title={mode === "dating" ? "Edit your pitch?" : "Retake your questions?"}
          body={mode === "dating" ? "Your existing matches will stay the same." : "Fresh answers change who you're matched with from here on. Your current matches stay exactly where they are."}
          confirmLabel={mode === "dating" ? "Edit pitch" : "Retake questions"}
          onClose={() => setConfirm(false)}
          onConfirm={() => {
            setConfirm(false);
            if (owner.reset()) open();
          }}
        />
      )}
    </section>
  );
}
export function OwnPhotos({
  subject,
  busy,
  onBusyChange,
}: {
  subject: string;
  busy: boolean;
  onBusyChange: (busy: boolean) => void;
}) {
  const generation = useAccountGeneration(subject);
  const photos = useSyncExternalStore(
    subscribeYouCache,
    () => getCachedYouPhotos(subject, generation),
    () => null,
  );
  const [version, setVersion] = useState(0),
    [error, setError] = useState<string | null>(null),
    [message, setMessage] = useState<string | null>(null);
  const [candidate, setCandidate] = useState<{
      file: File;
      position: number;
      id: number;
    } | null>(null),
    [draft, setDraft] = useState<{ blob: Blob; position: number } | null>(null),
    [broken, setBroken] = useState<number[]>([]);
  const mounted = useRef(false),
    recovery = useRef(false),
    sequence = useRef(0),
    running = useRef(false),
    controller = useRef<AbortController | null>(null),
    picker = useRef<HTMLInputElement>(null),
    picked = useRef(1);
  useEffect(() => {
    const guard = sequence,
      upload = controller;
    mounted.current = true;
    return () => {
      mounted.current = false;
      guard.current++;
      upload.current?.abort();
    };
  }, []);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const current = () => active && generation === authGeneration();
    const refresh = async (force = false) => {
      if (!current() || running.current) return;
      clearTimeout(timer);
      try {
        const before = getCachedYouPhotos(subject, generation);
        const rows = await loadYouPhotos(subject, generation, () => getOwnPhotos(subject), force);
        if (!current() || !rows) return;
        if (rows !== before || force) {
          setBroken([]);
          setError(null);
        }
        if (rows.length) {
          const refreshAt = getYouPhotosRefreshTime(subject, generation);
          clearTimeout(timer);
          timer = setTimeout(visible, Math.max(1000, refreshAt - Date.now()));
        }
      } catch (e) {
        if (current()) {
          setError(e instanceof Error ? e.message : "Could not load photos.");
        }
      }
    };
    const visible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void Promise.resolve().then(() => refresh(version > 0));
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [generation, subject, version]);
  async function update(blob: Blob, position: number) {
    if (running.current) return;
    running.current = true;
    onBusyChange(true);
    setError(null);
    setMessage(null);
    const generation = authGeneration(),
      id = sequence.current;
    const current = () =>
      mounted.current &&
      generation === authGeneration() &&
      id === sequence.current;
    controller.current = new AbortController();
    const result = await replaceOwnPhoto(
      subject,
      position,
      blob,
      current,
      controller.current.signal,
    );
    if (!current()) return;
    if (result.photos) {
      setBroken([]);
      recovery.current = false;
    }
    if (result.acknowledged) {
      setDraft(null);
      setMessage("Updated. Only you can see these until a mutual reveal.");
    }
    setError(result.error);
    running.current = false;
    onBusyChange(false);
  }
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby="own-photos-heading" className="you-section">
      <h2 id="own-photos-heading">Photos</h2>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3>Your three photos</h3>
          <p className="mt-1" aria-live="polite">
            {message ?? "Only you can see these. Sealed from matches until mutual reveal."}
          </p>
        </div>
        <button
          className={button + " shrink-0"}
          disabled={busy || photos === null}
          aria-pressed={editing}
          aria-label={editing ? "Done changing photos" : "Change photos"}
          onClick={() => {
            setEditing((v) => !v);
            setMessage(null);
          }}
        >
          {editing ? "Done" : "Change"}
        </button>
      </div>
      {photos === null && !error && <p role="status" className="sr-only">Loading photos…</p>}
        <div className="grid grid-cols-3 gap-2.5" aria-busy={photos === null && !error}>
          {([1, 2, 3] as const).map((position) => {
            const photo = photos?.find((p) => p.position === position);
            return (
              <button
                key={position}
                type="button"
                aria-label={`Photo ${position}`}
                disabled={!editing || busy || photos === null}
                className={`flex aspect-3/4 items-center justify-center overflow-hidden rounded-2xl border bg-(--surface-muted) disabled:opacity-100! ${photo ? "border-(--focus)" : editing ? "border-dashed border-(--border-strong)" : "border-(--border-subtle)"}`}
                onClick={() => {
                  picked.current = position;
                  picker.current?.click();
                }}
              >
                {photo && !broken.includes(position) ? (
                  <img
                    src={photo.photoUrl}
                    alt={`Your photo ${position}`}
                    className="size-full object-cover"
                    onError={() => {
                      if (!recovery.current) {
                        recovery.current = true;
                        setVersion((v) => v + 1);
                      } else {
                        setBroken((old) =>
                          old.includes(position) ? old : [...old, position],
                        );
                        setError(
                          "Could not load a photo. Refresh photos to try again.",
                        );
                      }
                    }}
                  />
                ) : photos === null ? null : editing ? (
                  "+"
                ) : (
                  <LockIcon size={16} aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      {/* Signed own-photo URLs come from the authenticated server. */}
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file || busy) return;
          if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
            setError("Choose a JPEG, PNG or WebP image.");
            return;
          }
          const id = ++sequence.current;
          setError(null);
          setMessage(null);
          setCandidate({ file, position: picked.current, id });
          onBusyChange(true);
        }}
      />
      {candidate && (
        <PhotoCropModal
          key={candidate.id}
          file={candidate.file}
          onClose={() => {
            sequence.current++;
            setCandidate(null);
            onBusyChange(false);
          }}
          onReplace={() => {
            sequence.current++;
            setCandidate(null);
            onBusyChange(false);
            picker.current?.click();
          }}
          onConfirm={(blob) => {
            if (candidate.id !== sequence.current || !mounted.current) return;
            const position = candidate.position;
            sequence.current++;
            setCandidate(null);
            setDraft({ blob, position });
            void update(blob, position);
          }}
        />
      )}
      {error && <p role="alert">{error}</p>}
      {error && (
        <div className="flex flex-wrap gap-3">
          <button
            className={button}
            disabled={busy}
            onClick={() => {
              recovery.current = false;
              setVersion((v) => v + 1);
            }}
          >
            Refresh photos
          </button>
          {draft && error && (
            <button
              className={button}
              disabled={busy}
              onClick={() => void update(draft.blob, draft.position)}
            >
              Retry photo update
            </button>
          )}
        </div>
      )}
    </section>
  );
}
