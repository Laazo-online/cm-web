import { OnboardingProvider } from "@/components/onboarding/OnboardingProvider";
import { SecondaryReturn } from "@/components/onboarding/SecondaryReturn";
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <OnboardingProvider><SecondaryReturn />{children}</OnboardingProvider>;
}
