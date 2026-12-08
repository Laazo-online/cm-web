import type { Metadata } from "next";
import { AnonymityVisual } from "@/components/landing/AnonymityVisual";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Manifesto } from "@/components/landing/Manifesto";
import { MatchesVisual } from "@/components/landing/MatchesVisual";
import { PrivacySection } from "@/components/landing/PrivacySection";
import { ValueSection } from "@/components/landing/ValueSection";
import { VerifiedVisual } from "@/components/landing/VerifiedVisual";

export const metadata: Metadata = {
  title: "laazo. be raw. be real.",
  description:
    "Meet friends and dates from your college.",
};

export default function Home() {
  return (
    <div className="w-full overflow-x-hidden bg-(--fern-800)" style={{ fontFamily: "var(--font-lz-sans)" }}>
      <Hero />
      <Manifesto />

      <ValueSection
        id="anonymity"
        index="01"
        eyebrow="Anonymity"
        theme="light"
        heading={
          <>
            Your face stays
            <br />
            private.
          </>
        }
        description="Your match sees a codename. Photos unlock when you both tap Reveal."
        visual={<AnonymityVisual />}
      />

      <ValueSection
        id="matches"
        index="02"
        eyebrow="Guaranteed matches"
        theme="dark"
        heading={
          <>
            No swiping.
            <br />
            Just a match.
          </>
        }
        description="Join the dating pool. When a match lands, their pitch gives you something to talk about."
        visual={<MatchesVisual />}
      />

      <ValueSection
        id="verified"
        index="03"
        eyebrow="Verified students"
        theme="light"
        visualWider
        heading="Same campus? Prove it."
        description="Use your college email to get in. Your address stays private."
        visual={<VerifiedVisual />}
      />

      <PrivacySection />
      <ClosingCta />
      <Footer />
    </div>
  );
}
