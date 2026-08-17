"use client";

interface AgeRangeSliderProps {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
  floor?: number;
  ceiling?: number;
}

const MIN_GAP = 1;

// Two overlapping native <input type="range"> elements rather than a
// custom pointer-drag component (cm-app's AgeRangeSlider is built on
// react-native-gesture-handler/reanimated, neither of which has a web
// counterpart here) — native ranges are already keyboard- and
// touch-accessible, which covers both the "desktop-native" and
// "phone-compatible" requirement without any gesture code. The dual-thumb
// look comes from stacking two inputs with a transparent track and giving
// only each thumb pointer-events (see .lz-range-thumb in globals.css).
export function AgeRangeSlider({
  min,
  max,
  onChange,
  floor = 18,
  ceiling = 35,
}: AgeRangeSliderProps) {
  const minPercent = ((min - floor) / (ceiling - floor)) * 100;
  const maxPercent = ((max - floor) / (ceiling - floor)) * 100;

  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex items-center justify-between text-[13px] font-medium text-(--sand-400)"
        style={{ fontFamily: "var(--font-lz-mono)" }}
      >
        <span>{min}</span>
        <span>{max}</span>
      </div>
      <div className="relative h-6">
        <div className="absolute top-1/2 h-1.5 w-full -translate-y-1/2 rounded-full bg-(--fern-600)" />
        <div
          className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-(--sand-500)"
          style={{ left: `${minPercent}%`, right: `${100 - maxPercent}%` }}
        />
        <input
          type="range"
          aria-label="Minimum age"
          min={floor}
          max={ceiling}
          value={min}
          onChange={(event) =>
            onChange(Math.min(Number(event.target.value), max - MIN_GAP), max)
          }
          className="lz-range-thumb absolute inset-0 w-full"
        />
        <input
          type="range"
          aria-label="Maximum age"
          min={floor}
          max={ceiling}
          value={max}
          onChange={(event) =>
            onChange(min, Math.max(Number(event.target.value), min + MIN_GAP))
          }
          className="lz-range-thumb absolute inset-0 w-full"
        />
      </div>
    </div>
  );
}
