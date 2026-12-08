import { EyeSlashIcon } from "@phosphor-icons/react/dist/ssr/EyeSlash";
import { FingerprintIcon } from "@phosphor-icons/react/dist/ssr/Fingerprint";
import { LockKeyIcon } from "@phosphor-icons/react/dist/ssr/LockKey";
import { FeatureCard } from "./FeatureCard";
import { Reveal } from "./Reveal";
import { SectionTag } from "./SectionTag";

const FEATURES = [
  {
    icon: <LockKeyIcon size={30} />,
    title: "Encrypted, always",
    description:
      "Your stored data is encrypted.",
  },
  {
    icon: <EyeSlashIcon size={30} />,
    title: "Private email",
    description:
      "Matches see your codename. Your email stays with you.",
  },
  {
    icon: <FingerprintIcon size={30} />,
    title: "Yours to erase",
    description:
      "Delete your profile from the You tab.",
  },
];

/** Section 04 — data privacy. Full-width, closing with a three-card feature grid. */
export function PrivacySection() {
  return (
    <section
      id="privacy"
      className="border-t border-(--border-subtle) bg-(--fern-900) px-6 py-[clamp(72px,12vh,150px)] sm:px-[clamp(24px,5vw,72px)]"
    >
      <div className="mx-auto max-w-[1200px]">
        <Reveal className="mb-7">
          <SectionTag number="04" label="Data privacy" />
        </Reveal>
        <Reveal
          as="h2"
          delayMs={60}
          className="m-0 mb-[22px] max-w-[16ch] text-[clamp(38px,5.6vw,76px)] leading-[1.02] font-normal tracking-[-0.015em] text-(--sand-300) text-pretty"
          style={{ fontFamily: "var(--font-lz-heading)" }}
        >
          Your account. Your call.
        </Reveal>
        <Reveal
          as="p"
          delayMs={120}
          className="m-0 mb-[clamp(44px,6vh,72px)] max-w-[52ch] text-[clamp(17px,1.5vw,20px)] leading-[1.7] text-(--paper-dim)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          Your college email and photos stay private by default.
        </Reveal>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-[18px]">
          {FEATURES.map((feature) => (
            <Reveal key={feature.title}>
              <FeatureCard
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
              />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
