import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Welcome — laazo.",
};

export default function WelcomePage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 text-center">
      <div>
        <h1
          className="text-[clamp(32px,5vw,44px)] text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You&rsquo;re in.
        </h1>
        <p
          className="mt-3 text-[15px] text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          The rest of laazo is coming soon.
        </p>
      </div>
    </div>
  );
}
