"use client";

import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const FRAME_W = 280;
const FRAME_H = 373; // 3:4, matching cm-app's crop aspect
const OUTPUT_W = 840;
const OUTPUT_H = 1120;
const MAX_ZOOM = 3;

interface PhotoCropModalProps {
  file: File | null;
  onClose: () => void;
  onReplace: () => void;
  onConfirm: (blob: Blob, previewUrl: string) => void;
}

// Basic reposition+zoom crop to a fixed 3:4 rect, built on plain pointer
// events + canvas — no gesture/crop library. cm-app's PhotoCropModal uses
// react-native-gesture-handler/reanimated, neither of which has a web
// equivalent available here, and the interaction is simple enough (drag to
// pan, a range input to zoom) not to need one.
//
// The caller (photos/page.tsx) remounts this component with a fresh `key`
// per crop session, so `file` is effectively constant for this instance's
// whole lifetime — the object URL and zoom/offset reset can happen as
// lazy useState initializers instead of a sync-on-prop-change effect.
export function PhotoCropModal({
  file,
  onClose,
  onReplace,
  onConfirm,
}: PhotoCropModalProps) {
  const [imageUrl] = useState(() => (file ? URL.createObjectURL(file) : null));
  const [naturalSize, setNaturalSize] = useState<{
    w: number;
    h: number;
  } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragState = useRef<{
    startX: number;
    startY: number;
    origin: { x: number; y: number };
  } | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  if (!file || !imageUrl) return null;

  // Revoked explicitly at each exit path below, rather than via a
  // useEffect cleanup — React Strict Mode (on by default for the App
  // Router since Next 13.5) deliberately double-invokes effects in dev
  // (mount → cleanup → mount again) to catch exactly this class of bug: a
  // cleanup-effect revoke fired on that first simulated unmount killed the
  // blob URL the still-mounted <img> was actively loading, before the real
  // unmount ever happened. Revoking on explicit user action instead has no
  // dependency on effect timing, so it can't race the image load.
  const release = () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  };

  const baseScale = naturalSize
    ? Math.max(FRAME_W / naturalSize.w, FRAME_H / naturalSize.h)
    : 1;
  const scale = baseScale * zoom;
  const displayW = naturalSize ? naturalSize.w * scale : FRAME_W;
  const displayH = naturalSize ? naturalSize.h * scale : FRAME_H;

  const clamp = (value: { x: number; y: number }) => ({
    x: Math.min(0, Math.max(FRAME_W - displayW, value.x)),
    y: Math.min(0, Math.max(FRAME_H - displayH, value.y)),
  });

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    (event.target as Element).setPointerCapture(event.pointerId);
    dragState.current = {
      startX: event.clientX,
      startY: event.clientY,
      origin: offset,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const { startX, startY, origin } = dragState.current;
    setOffset(
      clamp({
        x: origin.x + (event.clientX - startX),
        y: origin.y + (event.clientY - startY),
      }),
    );
  };

  const handlePointerUp = () => {
    dragState.current = null;
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    setOffset((prev) => clamp(prev));
  };

  const handleChoose = () => {
    if (!naturalSize || !imgRef.current) return;
    const cropX = -offset.x / scale;
    const cropY = -offset.y / scale;
    const cropW = FRAME_W / scale;
    const cropH = FRAME_H / scale;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_W;
    canvas.height = OUTPUT_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(
      imgRef.current,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      OUTPUT_W,
      OUTPUT_H,
    );
    canvas.toBlob(
      (blob) => {
        // Safe to release here regardless: drawImage above already read
        // every pixel it needs out of the decoded <img> synchronously, so
        // the source blob URL's validity from this point on doesn't matter.
        release();
        if (blob) onConfirm(blob, canvas.toDataURL("image/jpeg", 0.85));
      },
      "image/jpeg",
      0.85,
    );
  };

  const handleClose = () => {
    release();
    onClose();
  };

  const handleReplace = () => {
    release();
    onReplace();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-6">
      <div className="flex w-full max-w-100 flex-col items-center gap-5 rounded-[20px] border border-(--border-subtle) bg-(--fern-700) p-6">
        <div className="flex w-full items-center justify-between">
          <button
            type="button"
            onClick={handleReplace}
            className="text-[14px] font-medium text-(--paper-dim) hover:text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            Replace
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="text-2xl leading-none text-(--paper-dim) hover:text-(--sand-300)"
          >
            &#215;
          </button>
        </div>

        <div
          className="relative touch-none overflow-hidden rounded-2xl bg-(--fern-800)"
          style={{ width: FRAME_W, height: FRAME_H, cursor: "grab" }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageUrl}
            alt=""
            draggable={false}
            onLoad={(event) => {
              const el = event.currentTarget;
              setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
            }}
            style={{
              position: "absolute",
              left: offset.x,
              top: offset.y,
              width: displayW,
              height: displayH,
              maxWidth: "none",
              userSelect: "none",
            }}
          />
        </div>

        <input
          type="range"
          aria-label="Zoom"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(event) => handleZoomChange(Number(event.target.value))}
          className="w-full"
        />

        <button
          type="button"
          onClick={handleChoose}
          className="h-12 w-full rounded-full bg-(--sand-500) text-[15px] font-semibold text-(--accent-text) transition-colors hover:bg-(--sand-400)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Choose
        </button>
      </div>
    </div>
  );
}
