import type { PitchCardData } from "@/lib/chatApi";

export function PitchCard({ pitch }: { pitch: PitchCardData }) {
  return (
    <div className="mx-4 mt-4 rounded-2xl bg-(--fern-700) p-4">
      <p
        className="text-xs uppercase tracking-wide text-(--sand-400)"
        style={{ fontFamily: "var(--font-lz-mono)" }}
      >
        {pitch.displayHandle}
      </p>
      <p
        className="mt-2 text-sm leading-relaxed text-(--sand-300)"
        style={{ fontFamily: "var(--font-lz-sans)" }}
      >
        {pitch.pitch}
      </p>
      {pitch.funFact && (
        <p
          className="mt-2 text-xs text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          {pitch.funFact}
        </p>
      )}
    </div>
  );
}
