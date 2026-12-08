import { SealCheckIcon } from "@phosphor-icons/react/dist/ssr/SealCheck";
import { InfoCard } from "./InfoCard";

export function VerifiedVisual() {
  return <InfoCard tone="solid">
    <p className="text-base font-medium text-(--focus)">College verification</p>
    <h3 className="text-3xl text-(--text)">Your campus email.</h3>
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-(--hairline-strong) bg-(--bg) p-4 text-base text-(--text-muted)">
      student@college.edu <SealCheckIcon size={24} weight="fill" className="shrink-0 text-(--focus)" />
    </div>
    <p className="text-lg text-(--text)">Email verified. You’re in.</p>
  </InfoCard>;
}
