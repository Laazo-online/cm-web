"use client";

import { ReturnLink } from "@/components/ReturnLink";
import { LashEye } from "@/components/LashEye";
import Image from "next/image";
import { IconChevronLeft } from "@/components/icons";
import { avatarForHandle } from "@/lib/avatars";
import type { RevealStatus } from "@/lib/chatApi";

export function ChatHeader({ displayHandle, name, backHref = "/matches", status, onOpenReveal }: {
  displayHandle: string;
  name: string;
  backHref?: "/matches" | "/weekly-event";
  status: RevealStatus | null;
  onOpenReveal: () => void;
}) {
  const invited = status?.otherReady && !status.selfReady;
  return (
    <header className="flex min-h-14 items-center gap-3 border-b border-(--hairline) px-3 py-2 sm:px-5">
      <ReturnLink href={backHref} aria-label="Back to matches" className="grid size-10 shrink-0 place-items-center rounded-full text-(--text-muted) hover:bg-(--surface)">
        <IconChevronLeft size={24} />
      </ReturnLink>
      <button type="button" aria-label={`About ${name}`} onClick={onOpenReveal} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <Image src={avatarForHandle(displayHandle)} width={36} height={36} alt="" className="rounded-full" />
        <span className="truncate text-[15px] font-semibold text-(--text)">{name}</span>
      </button>
      <button type="button" aria-label={status?.revealed ? "Photo reveal: view revealed photos" : "Photo reveal: photos still private"} onClick={onOpenReveal}
        className={`grid size-10 shrink-0 place-items-center rounded-full border hover:bg-(--surface) ${invited || status?.revealed ? "border-(--accent)/50 text-(--focus)" : "border-(--hairline-strong) text-(--text-muted)"} ${status?.revealed ? "bg-(--accent)/15" : ""} ${invited ? "motion-safe:animate-pulse" : ""}`}>
        <LashEye open={status?.revealed} />
      </button>
    </header>
  );
}
