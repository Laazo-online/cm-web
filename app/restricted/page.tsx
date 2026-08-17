import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Restricted — laazo.",
};

const SUPPORT_EMAIL = "info@laazo.online";

// Reached only from onboarding/profile-basics' DOB-re-entry fallback, after
// a re-entered date of birth resolved to under-18 and the account was
// already permanently blocked and deleted server-side (see
// app/api/users/me/dob-mismatch-block/route.ts). Not part of the AuthFlow
// wizard's own inline "restricted" step (components/auth/steps/
// RestrictedStep.tsx) — that one fires pre-account, during signup; this is
// a standalone dead end reached by full navigation after the account no
// longer exists.
export default function RestrictedPage() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-(--fern-800) px-6 text-center">
      <div className="flex flex-col items-center gap-4">
        <h1
          className="text-[clamp(28px,4.5vw,36px)] text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          You must be 18 to use Laazo.
        </h1>
        <p
          className="text-[15px] leading-normal text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          You won&rsquo;t be able to sign up. Laazo is for university students
          18 and older only.
        </p>
        <a
          href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Age restriction - Laazo")}`}
          className="text-[14px] font-medium text-(--sand-400) hover:text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Think this was a mistake? Contact support
        </a>
      </div>
    </div>
  );
}
