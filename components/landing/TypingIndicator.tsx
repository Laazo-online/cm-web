const DELAYS_MS = [0, 150, 300];

/** The three bouncing dots that stand in for "still typing" in the phone mock. */
export function TypingIndicator() {
  return (
    <div className="inline-flex items-center gap-[5px] self-start rounded-full bg-(--fern-600) px-[14px] py-[11px]">
      {DELAYS_MS.map((delay) => (
        <span
          key={delay}
          className="h-[6px] w-[6px] rounded-full bg-(--smoke)"
          style={{
            animation: "lz-bounce 1.2s infinite",
            animationDelay: `${delay}ms`,
          }}
        />
      ))}
    </div>
  );
}
