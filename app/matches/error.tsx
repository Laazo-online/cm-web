"use client";

// Backstop for anything that slips past the try/catch guards in
// layout.tsx and [matchId]/page.tsx — a Next.js App Router error boundary
// scoped to the whole /matches tree.
export default function MatchesError({
}: {
  error: Error & { digest?: string };
}) {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center gap-4 bg-(--fern-800) px-6 text-center">
      <p
        className="text-lg text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-heading)" }}
      >
        Something went wrong.
      </p>
      <button
        type="button"
        onClick={() => { const url = new URL(window.location.href); url.searchParams.delete("__cm_retry"); window.location.assign(url.href); }}
        className="rounded-full bg-(--sand-500) px-6 py-2 text-sm font-semibold text-(--fern-800)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        Try again
      </button>
    </div>
  );
}
