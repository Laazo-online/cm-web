"use client";

import { useRef, useState, type PointerEvent } from "react";

interface AgeRangeSliderProps {
  min: number;
  max: number;
  onChange: (min: number, max: number) => void;
  floor?: number;
  ceiling?: number;
  disabled?: boolean;
}

const MIN_GAP = 1;
const THUMB_RADIUS = 11;

export function AgeRangeSlider({
  min,
  max,
  onChange,
  floor = 18,
  ceiling = 35,
  disabled = false,
}: AgeRangeSliderProps) {
  const [draft, setDraft] = useState<[number, number] | null>(null);
  const drag = useRef<{
    pointer: number;
    thumb: 0 | 1;
    left: number;
    width: number;
  }>(null);
  const lowInput = useRef<HTMLInputElement>(null);
  const highInput = useRef<HTMLInputElement>(null);
  const [low, high] = draft ?? [min, max];
  const percent = (age: number) => ((age - floor) / (ceiling - floor)) * 100;

  function rangeAt(thumb: 0 | 1, value: number): [number, number] {
    return thumb === 0
      ? [Math.max(floor, Math.min(value, max - MIN_GAP)), max]
      : [min, Math.min(ceiling, Math.max(value, min + MIN_GAP))];
  }

  function ageAt(x: number, left: number, width: number) {
    const position = Math.max(0, Math.min(1, (x - left) / width));
    return Math.round(floor + position * (ceiling - floor));
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.isPrimary || event.button !== 0 || drag.current)
      return;
    const rect = event.currentTarget.getBoundingClientRect();
    const left = rect.left + THUMB_RADIUS;
    const width = Math.max(1, rect.width - THUMB_RADIUS * 2);
    const value = ageAt(event.clientX, left, width);
    const thumb =
      value <= min || Math.abs(value - min) < Math.abs(value - max) ? 0 : 1;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    (thumb === 0 ? lowInput : highInput).current?.focus({
      preventScroll: true,
    });
    drag.current = { pointer: event.pointerId, thumb, left, width };
    setDraft(rangeAt(thumb, value));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (active?.pointer !== event.pointerId) return;
    setDraft(
      rangeAt(active.thumb, ageAt(event.clientX, active.left, active.width)),
    );
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const active = drag.current;
    if (active?.pointer !== event.pointerId) return;
    drag.current = null;
    setDraft(null);
    if (event.type === "pointerup" && !disabled) {
      const [nextMin, nextMax] = rangeAt(
        active.thumb,
        ageAt(event.clientX, active.left, active.width),
      );
      if (nextMin !== min || nextMax !== max) onChange(nextMin, nextMax);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between font-mono text-[13px] font-medium text-(--sand-400)">
        <span>{low}</span>
        <span>{high}</span>
      </div>
      <div
        className="relative h-10 touch-none select-none"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={finish}
        onLostPointerCapture={finish}
      >
        <div className="pointer-events-none absolute inset-x-[11px] top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-(--fern-600)">
          <div
            className="absolute inset-y-0 rounded-full bg-(--sand-500)"
            style={{
              left: `${percent(low)}%`,
              right: `${100 - percent(high)}%`,
            }}
          />
        </div>
        <input
          ref={lowInput}
          type="range"
          aria-label="Minimum age"
          min={floor}
          max={ceiling}
          value={low}
          disabled={disabled}
          className="lz-range-thumb absolute inset-0 size-full"
          onChange={(event) =>
            onChange(...rangeAt(0, Number(event.target.value)))
          }
        />
        <input
          ref={highInput}
          type="range"
          aria-label="Maximum age"
          min={floor}
          max={ceiling}
          value={high}
          disabled={disabled}
          className="lz-range-thumb absolute inset-0 size-full"
          onChange={(event) =>
            onChange(...rangeAt(1, Number(event.target.value)))
          }
        />
      </div>
    </div>
  );
}
