import type { Metadata } from "next";
import { AnonymityVisual } from "@/components/landing/AnonymityVisual";
import { ClosingCta } from "@/components/landing/ClosingCta";
import { Footer } from "@/components/landing/Footer";
import { Hero } from "@/components/landing/Hero";
import { Manifesto } from "@/components/landing/Manifesto";
import { MatchesVisual } from "@/components/landing/MatchesVisual";
import { Nav } from "@/components/landing/Nav";
import { PrivacySection } from "@/components/landing/PrivacySection";
import { ValueSection } from "@/components/landing/ValueSection";
import { VerifiedVisual } from "@/components/landing/VerifiedVisual";

export const metadata: Metadata = {
  title: "laazo. — be raw. be real.",
  description:
    "Connect with people from your college — no profiles, no performance, no pretence.",
};

export default function Home() {
  return (
    <div className="w-full overflow-x-hidden bg-(--fern-800)">
      <Nav />
      <Hero />
      <Manifesto />

      <ValueSection
        id="anonymity"
        index="01"
        eyebrow="Anonymity"
        theme="light"
        heading={
          <>
            They never know
            <br />
            it&rsquo;s you.
          </>
        }
        description={
          <>
            You show up as a codename — nothing else. Your name, your face, your
            details stay with you. The person you&rsquo;re matched with sees a
            conversation, not a profile. You reveal yourself only when you{" "}
            <em className="text-(--sand-300) italic">both</em> decide to.
          </>
        }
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
        description={
          <>
            No faces to judge in a split second, no endless deck to burn
            through. You join the matchmaking pool and we pair you directly —
            and once you&rsquo;re in, a match is{" "}
            <em className="text-(--sand-300) italic">guaranteed</em>. Everyone
            here came to actually talk.
          </>
        }
        visual={<MatchesVisual />}
      />

      <ValueSection
        id="verified"
        index="03"
        eyebrow="Verified students"
        theme="light"
        visualWider
        heading="Only real people from your university."
        description="Every account is checked against a real university email before it's let in. So everyone you meet is a verified student on your campus — not a bot, not a stranger three time zones away. The same halls, the same lectures, the same late nights."
        visual={<VerifiedVisual />}
      />

      <PrivacySection />
      <ClosingCta />
      <Footer />
    </div>
  );
}
