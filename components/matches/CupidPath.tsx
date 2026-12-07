"use client";

import { useEffect, useId, useRef, useState } from "react";

// Flight geometry and glyph from the Laazo app's welcome screen.
interface Pt {
  x: number;
  y: number;
}

interface CubicSegment {
  p0: Pt;
  p1: Pt;
  p2: Pt;
  p3: Pt;
}

/** Builds the full right-edge -> heart -> left-edge path for the given window size. */
function buildFlightGeometry(width: number): string {
  const laneY = 100;
  const heartScale = 1.8;
  const tipX = width / 2;
  const tipY = laneY + 34 * heartScale;

  const entry: Pt = { x: width + 26, y: laneY - 8 };
  const aMid: Pt = { x: width * 0.74, y: laneY - 24 };
  const heartTip: Pt = { x: tipX, y: tipY };
  const eMid: Pt = { x: tipX - width * 0.24, y: laneY - 24 };
  const exitPoint: Pt = { x: -26, y: laneY - 8 };

  // Hand-tuned symmetric heart (tip at bottom-center), 4 cubic segments,
  // offset onto the lane so the approach/exit lines meet it seamlessly at
  // the tip with no jump.
  const heartLocal = [
    { p1: { x: 22, y: 10 }, p2: { x: 37, y: -10 }, p3: { x: 37, y: -24 } },
    { p1: { x: 37, y: -46 }, p2: { x: 11, y: -43 }, p3: { x: 0, y: -22 } },
    { p1: { x: -11, y: -43 }, p2: { x: -37, y: -46 }, p3: { x: -37, y: -24 } },
    { p1: { x: -37, y: -10 }, p2: { x: -22, y: 10 }, p3: { x: 0, y: 34 } },
  ].map((seg) => ({
    p1: { x: tipX + seg.p1.x * heartScale, y: laneY + seg.p1.y * heartScale },
    p2: { x: tipX + seg.p2.x * heartScale, y: laneY + seg.p2.y * heartScale },
    p3: { x: tipX + seg.p3.x * heartScale, y: laneY + seg.p3.y * heartScale },
  }));

  const segments: CubicSegment[] = [
    {
      p0: entry,
      p1: { x: width * 0.9, y: laneY - 30 },
      p2: { x: width * 0.8, y: laneY + 10 },
      p3: aMid,
    },
    {
      p0: aMid,
      p1: { x: width * 0.66, y: laneY - 40 },
      p2: { x: width * 0.56, y: laneY + 16 },
      p3: heartTip,
    },
    { p0: heartTip, ...heartLocal[0] },
    { p0: heartLocal[0].p3, ...heartLocal[1] },
    { p0: heartLocal[1].p3, ...heartLocal[2] },
    { p0: heartLocal[2].p3, ...heartLocal[3] },
    {
      p0: heartLocal[3].p3,
      p1: { x: tipX - width * 0.1, y: laneY + 16 },
      p2: { x: tipX - width * 0.18, y: laneY - 40 },
      p3: eMid,
    },
    {
      p0: eMid,
      p1: { x: tipX - width * 0.3, y: laneY - 30 },
      p2: { x: tipX - width * 0.4, y: laneY + 10 },
      p3: exitPoint,
    },
  ];

  let d = `M ${segments[0].p0.x} ${segments[0].p0.y}`;
  segments.forEach((s) => {
    d += ` C ${s.p1.x} ${s.p1.y} ${s.p2.x} ${s.p2.y} ${s.p3.x} ${s.p3.y}`;
  });

  return d;
}

const flightDuration = 4.5;
const holdDuration = 2.5;
const fadeDuration = 1.2;
const cycleDuration = flightDuration + holdDuration + fadeDuration + 3.5;
const flightEnd = flightDuration / cycleDuration;
const holdEnd = (flightDuration + holdDuration) / cycleDuration;
const fadeEnd = (flightDuration + holdDuration + fadeDuration) / cycleDuration;
const timing = {
  begin: "1.26s",
  dur: `${cycleDuration}s`,
  repeatCount: "indefinite",
};
const easing = "0.42 0 0.58 1;0 0 1 1";

export function CupidPath() {
  const scene = useRef<SVGSVGElement>(null);
  const trailId = useId();
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const svg = scene.current;
    if (!svg) return;
    const observer = new ResizeObserver(() => setWidth(svg.clientWidth));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  return (
    <svg
      ref={scene}
      aria-hidden="true"
      className="pointer-events-none block h-[200px] w-full overflow-hidden motion-reduce:hidden"
    >
      {width > 0 && (
        <>
          <path
            id={trailId}
            d={buildFlightGeometry(width)}
            pathLength={1}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="1 1"
            strokeDashoffset={1}
          >
            <animate
              {...timing}
              attributeName="stroke-dashoffset"
              values="1;0;0"
              calcMode="spline"
              keyTimes={`0;${flightEnd};1`}
              keySplines={easing}
            />
            <animate
              {...timing}
              attributeName="opacity"
              values="1;1;0;0"
              keyTimes={`0;${holdEnd};${fadeEnd};1`}
            />
          </path>
          <g opacity={0}>
            <animateMotion
              {...timing}
              calcMode="spline"
              keyTimes={`0;${flightEnd};1`}
              keyPoints="0;1;1"
              keySplines={easing}
            >
              <mpath href={`#${trailId}`} />
            </animateMotion>
            <animate
              {...timing}
              attributeName="opacity"
              values="0;1;1;0;0"
              keyTimes={`0;${flightEnd * 0.04};${flightEnd * 0.96};${flightEnd};1`}
            />
            <g
              transform="translate(-11 -11) scale(0.9167)"
              className="drop-shadow-[0_0_5px_var(--accent)]"
            >
              <path
                d="M3,12 L9,8.5 L9,10.3 L21,10.3 L21,13.7 L9,13.7 L9,15.5 Z"
                fill="var(--text)"
              />
              <path
                d="M14,10 C16,5 20,4 22,6 C19,7 16,9 15,11 Z"
                fill="var(--accent)"
                opacity={0.85}
              />
              <path
                d="M14,14 C16,19 20,20 22,18 C19,17 16,15 15,13 Z"
                fill="var(--accent)"
                opacity={0.85}
              />
            </g>
          </g>
        </>
      )}
    </svg>
  );
}
