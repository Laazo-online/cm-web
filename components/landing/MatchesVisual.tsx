import Image from "next/image";
import { avatarForHandle, formatHandle } from "@/lib/avatars";
import { InfoCard } from "./InfoCard";

export function MatchesVisual() {
  return <InfoCard>
    <p className="text-base font-semibold text-(--focus)">Someone new just landed here ↓</p>
    <div className="flex items-center gap-4"><Image src={avatarForHandle("storage-full-137")} width={52} height={52} alt="" className="rounded-full" /><strong className="text-xl">{formatHandle("storage-full-137")}</strong></div>
    <div className="rounded-2xl border border-(--hairline) bg-(--bg) p-5"><h3 className="mb-2 text-xl text-(--focus)">Their pitch</h3><p className="text-lg">I know a chai spot that stays open past midnight. Bring your worst playlist.</p></div>
  </InfoCard>;
}
