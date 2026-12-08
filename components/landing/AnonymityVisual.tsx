import Image from "next/image";
import { avatarForHandle, formatHandle } from "@/lib/avatars";
import { EyeClosedIcon } from "@phosphor-icons/react/dist/ssr/EyeClosed";
import { InfoCard } from "./InfoCard";

export function AnonymityVisual() {
  return <InfoCard>
    <div className="flex items-center gap-4">
      <Image src={avatarForHandle("cache-miss-181")} alt="" width={60} height={60} className="rounded-full" />
      <div><strong className="text-xl">{formatHandle("cache-miss-181")}</strong><p className="text-base text-(--text-muted)">Still anonymous</p></div>
    </div>
    <div className="flex items-center gap-4 rounded-2xl border border-(--hairline) bg-(--bg) p-5"><EyeClosedIcon size={28} className="text-(--focus)" /><div><strong>Photo reveal</strong><p className="text-base text-(--text-muted)">Waiting for both of you</p></div></div>
  </InfoCard>;
}
