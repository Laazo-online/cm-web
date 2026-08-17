"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { PhotoCropModal } from "@/components/onboarding/PhotoCropModal";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { FormButton } from "@/components/auth/FormButton";
import {
  completePhotos,
  getPhotoUploadUrls,
  type PhotoUploadUrl,
} from "@/lib/onboarding";

export default function PhotosPage() {
  const router = useRouter();

  const [slots, setSlots] = useState<PhotoUploadUrl[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [originalFiles, setOriginalFiles] = useState<Record<number, File>>({});
  const [croppedBlobs, setCroppedBlobs] = useState<Record<number, Blob>>({});
  const [previewUrls, setPreviewUrls] = useState<Record<number, string>>({});
  const [cropPosition, setCropPosition] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickPositionRef = useRef<number | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Same shape as open-questions/page.tsx's applyCatalogResult — the
  // effect below calls its own inline async IIFE (matching
  // hooks/useAuth.tsx's fetch-on-mount pattern) so nothing setState-related
  // happens synchronously within the effect body itself.
  const applyUploadUrlsResult = ({
    data,
    error: fetchError,
  }: Awaited<ReturnType<typeof getPhotoUploadUrls>>) => {
    if (fetchError || !data) {
      setLoadError(fetchError ?? "Could not prepare photo upload.");
    } else {
      setSlots(data.urls);
    }
    setLoading(false);
  };

  useEffect(() => {
    (async () => {
      applyUploadUrlsResult(await getPhotoUploadUrls());
    })();
  }, []);

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError(null);
    getPhotoUploadUrls().then(applyUploadUrlsResult);
  };

  const triggerPick = (position: number) => {
    pickPositionRef.current = position;
    fileInputRef.current?.click();
  };

  const handleFileChosen = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    const position = pickPositionRef.current;
    event.target.value = "";
    if (!file || position === null) return;
    setOriginalFiles((prev) => ({ ...prev, [position]: file }));
    setCropPosition(position);
  };

  const handleSlotClick = (position: number) => {
    if (originalFiles[position]) {
      setCropPosition(position);
    } else {
      triggerPick(position);
    }
  };

  const handleCropConfirm = (blob: Blob, previewUrl: string) => {
    if (cropPosition === null) return;
    setCroppedBlobs((prev) => ({ ...prev, [cropPosition]: blob }));
    setPreviewUrls((prev) => ({ ...prev, [cropPosition]: previewUrl }));
    setCropPosition(null);
  };

  const handleCropReplace = () => {
    const position = cropPosition;
    setCropPosition(null);
    if (position !== null) triggerPick(position);
  };

  const allPicked =
    slots.length === 3 && slots.every((s) => !!croppedBlobs[s.position]);

  // Presigned URLs are short-lived — the ones fetched on mount may have
  // expired by the time the user finishes picking and cropping 3 photos,
  // so this requests fresh ones right before actually uploading. Uploads
  // run in parallel.
  const handleFinish = async () => {
    if (!allPicked) return;
    setSubmitting(true);
    setError(null);

    const { data: fresh, error: freshError } = await getPhotoUploadUrls();
    if (freshError || !fresh) {
      setSubmitting(false);
      setError(freshError ?? "Could not prepare photo upload.");
      return;
    }

    try {
      await Promise.all(
        fresh.urls.map(async (slot) => {
          const blob = croppedBlobs[slot.position];
          const uploadResponse = await fetch(slot.uploadUrl, {
            method: "PUT",
            body: blob,
            headers: { "Content-Type": "image/jpeg" },
          });
          if (!uploadResponse.ok) {
            throw new Error(
              `A photo failed to upload (${uploadResponse.status}). Please try again.`,
            );
          }
        }),
      );
    } catch (err) {
      setSubmitting(false);
      setError(
        err instanceof Error
          ? err.message
          : "A photo failed to upload. Please try again.",
      );
      return;
    }

    const { error: completeError } = await completePhotos(
      fresh.urls.map((s) => ({ position: s.position, s3Key: s.s3Key })),
    );
    setSubmitting(false);
    if (completeError) {
      setError(completeError);
      return;
    }
    router.push("/welcome");
  };

  if (loading) {
    return (
      <OnboardingCard step="photos" title="Loading…">
        <div className="h-24" />
      </OnboardingCard>
    );
  }

  if (loadError) {
    return (
      <OnboardingCard
        step="photos"
        title="Couldn&rsquo;t prepare photo upload."
      >
        <div className="flex flex-col items-center gap-4 py-8">
          <p
            className="text-[14px] text-(--danger)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            {loadError}
          </p>
          <FormButton type="button" onClick={handleRetryLoad}>
            Try again
          </FormButton>
        </div>
      </OnboardingCard>
    );
  }

  return (
    <OnboardingCard
      step="photos"
      title="Add 3 photos."
      subtitle="Faces come later — these stay private until you and a match both choose to reveal."
    >
      <ErrorBanner message={error} onDismiss={() => setError(null)} />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChosen}
      />

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap justify-center gap-4">
          {slots.map((slot) => {
            const preview = previewUrls[slot.position];
            return (
              <button
                key={slot.position}
                type="button"
                onClick={() => handleSlotClick(slot.position)}
                className={`relative flex aspect-3/4 w-36 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-1.5 transition-colors sm:w-44 ${
                  preview
                    ? "border-(--sand-500)"
                    : "border-(--border-strong) hover:border-(--sand-400)"
                }`}
                style={{ backgroundColor: "var(--fern-800)" }}
              >
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={preview}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-3xl text-(--smoke)">+</span>
                )}
              </button>
            );
          })}
        </div>

        <FormButton
          type="button"
          onClick={handleFinish}
          disabled={!allPicked || submitting}
        >
          {submitting ? "Finishing…" : "Finish"}
        </FormButton>
      </div>

      {cropPosition !== null && (
        <PhotoCropModal
          key={cropPosition}
          file={originalFiles[cropPosition] ?? null}
          onClose={() => setCropPosition(null)}
          onReplace={handleCropReplace}
          onConfirm={handleCropConfirm}
        />
      )}
    </OnboardingCard>
  );
}
