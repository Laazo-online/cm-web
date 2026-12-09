export function LashEye({ open = false, size = 24, className }: { open?: boolean; size?: number; className?: string }) {
  return (
    <svg aria-hidden="true" className={className} width={size} height={size} viewBox="0 0 28 28" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <g className={`origin-center motion-safe:transition-[opacity,transform] motion-safe:duration-300 ${open ? "scale-y-50 opacity-0" : "opacity-100"}`}>
        <path d="M3.5 12 Q14 22.5 24.5 12 M6.5 14.5 l-2 2.7 M11 16.6 l-.8 3 M17 16.6 l.8 3 M21.5 14.5 l2 2.7" />
      </g>
      <g className={`origin-center motion-safe:transition-[opacity,transform] motion-safe:duration-300 ${open ? "opacity-100" : "scale-y-0 opacity-0"}`}>
        <path d="M3 14 Q14 1 25 14 Q14 27 3 14Z M6.5 10.6 l-1.6-2.3 M11 8 l-.8-2.6 M17 8 l.8-2.6 M21.5 10.6 l1.6-2.3" />
        <circle cx="14" cy="14" r="3.4" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
