"use client";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
import { onboardingStepHref } from "@/lib/onboardingStepHref";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingCard } from "@/components/onboarding/OnboardingCard";
import { PhotoCropModal } from "@/components/onboarding/PhotoCropModal";
import { ErrorBanner } from "@/components/auth/ErrorBanner";
import { useOnboardingJourney } from "@/components/onboarding/OnboardingProvider";
import { getOnboardingStatus, getTraitQuestions, resolveDatingStepRoute, validTraitCatalog } from "@/lib/onboarding";
import { FormButton } from "@/components/auth/FormButton";
import {
  completePhotos,
  getPhotoUploadUrls,
  type PhotoUploadUrl,
} from "@/lib/onboarding";

export default function PhotosPage() {
  const router = useRouter();
  const journey = useOnboardingJourney();
  const loadVersion = useRef(0);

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
  const [sessionChanged, setSessionChanged] = useState(false);

  const prepare = async (version: number) => {
    setLoading(true); setLoadError(null);
    if (!await journey.queue.drain()) {
      if (version === loadVersion.current) router.replace(onboardingStepHref("/onboarding/trait-questions"));
      return;
    }
    if (version !== loadVersion.current) return;
    const status = await getOnboardingStatus();
    if (version !== loadVersion.current) return;
    if (!status.data || status.error || !status.subject) { setLoadError(status.error ?? "Could not verify your session."); setLoading(false); return; }
    if (!journey.pin(status.subject)) { setLoadError("Your session changed. Please restart onboarding."); setLoading(false); return; }
    const route = resolveDatingStepRoute(status.data);
    if (status.data.onboardingStatus === "completed" || ["not_started", "profile_basics", "open_answers"].includes(status.data.onboardingStep)) { router.replace(onboardingStepHref(route)); return; }
    const catalog = await getTraitQuestions(status.subject);
    if (version !== loadVersion.current) return;
    if (!catalog.data || catalog.error || !validTraitCatalog(catalog.data)) { setLoadError(catalog.error ?? "Could not verify questions. Please try again."); setLoading(false); return; }
    if (catalog.data.nextTraitQuestionId !== null) { router.replace(onboardingStepHref("/onboarding/trait-questions")); return; }
    const result = await getPhotoUploadUrls(status.subject);
    if (version !== loadVersion.current) return;
    if (result.error || !result.data) setLoadError(result.error ?? "Could not prepare photo upload.");
    else setSlots(result.data.urls);
    setLoading(false);
  };
  useLayoutEffect(() => { const guard = loadVersion; return () => { guard.current++; }; }, []);
  useEffect(() => {
    const guard = loadVersion;
    const version = ++guard.current;
    void prepare(version);
    return () => { guard.current++; };
    // The journey is stable for the mounted onboarding layout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [journey, router]);
  const handleRetryLoad = () => { void prepare(++loadVersion.current); };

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
    if (!allPicked || submitting) return;
    const version = loadVersion.current;
    setSubmitting(true);
    setError(null);

    if (!await journey.queue.drain() || !journey.subject) {
      if (version !== loadVersion.current) return;
      setSubmitting(false); router.replace(onboardingStepHref("/onboarding/trait-questions")); return;
    }
    if (version !== loadVersion.current) return;
    let photos: { position: number; s3Key: string }[];
    try {
      const form = new FormData();
      for (const { position } of slots) form.set(String(position), croppedBlobs[position], position + ".jpg");
      const response = await fetch("/api/onboarding/photos/upload", {
        method: "POST", headers: { "x-onboarding-subject": journey.subject }, body: form,
      });
      const result = await response.json().catch(() => null);
      if (version !== loadVersion.current) return;
      if (response.status === 409) setSessionChanged(true);
      if (!response.ok || !Array.isArray(result?.photos)) {
        setError(result?.error ?? "Could not upload your photos. Please try again.");
        setSubmitting(false);
        return;
      }
      photos = result.photos;
    } catch {
      if (version !== loadVersion.current) return;
      setError("Could not reach the website. Check your connection and try again.");
      setSubmitting(false);
      return;
    }

    if (version !== loadVersion.current) return;
    if (!await journey.queue.drain() || !journey.subject) { if (version !== loadVersion.current) return; setSubmitting(false); router.replace(onboardingStepHref("/onboarding/trait-questions")); return; }
    if (version !== loadVersion.current) return;
    const { error: completeError, status: completeStatus } = await completePhotos(journey.subject,
      photos,
    );
    if (version !== loadVersion.current) return;
    setSubmitting(false);
    if (completeError) {
      if (completeStatus === 409) setSessionChanged(true);
      setError(completeError);
      return;
    }
    router.replace("/welcome");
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
          <FormButton type="button" onClick={loadError.includes("session changed") ? () => window.location.assign("/onboarding") : handleRetryLoad}>
            {loadError.includes("session changed") ? "Restart onboarding" : "Try again"}
          </FormButton>
        </div>
      </OnboardingCard>
    );
  }

  return (
    <OnboardingCard
      step="photos"
      title="Add 3 photos."
      subtitle="Your photos stay hidden until you and a match both choose to reveal them. They’re still hidden from everyone else."
    >
      {!submitting && !sessionChanged && <SecondaryReturn />}
      {sessionChanged ? <div role="alert"><p>Your session changed. Restart onboarding to continue.</p><FormButton type="button" onClick={() => window.location.assign("/onboarding")}>Restart onboarding</FormButton></div> : <ErrorBanner message={error} onDismiss={() => setError(null)} />}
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
          disabled={!allPicked || submitting || sessionChanged}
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
