import { BatteryFullIcon } from "@phosphor-icons/react/dist/ssr/BatteryFull";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CellSignalFullIcon } from "@phosphor-icons/react/dist/ssr/CellSignalFull";
import { EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import Image from "next/image";
import { avatarForHandle, formatHandle } from "@/lib/avatars";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/ssr/PaperPlaneTilt";
import { WifiHighIcon } from "@phosphor-icons/react/dist/ssr/WifiHigh";
import { ChatBubble } from "./ChatBubble";
const previewHandle = "cache-miss-181";

/** The iPhone-style chat preview shown beside the hero copy. */
export function PhonePreview() {
  return (
    <div
      className="relative h-[512px] w-[264px] max-w-full overflow-hidden rounded-[44px] border border-(--border-strong) bg-(--fern-800)"
      style={{ boxShadow: "0 40px 90px rgba(0,0,0,.5), 0 0 0 10px var(--surface-inset)" }}
    >
      <div className="flex items-center justify-between px-[26px] pt-4">
        <span
          className="text-[13px] font-semibold text-(--sand-300)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          9:41
        </span>
        <span className="flex items-center gap-[6px] text-(--sand-300)">
          <CellSignalFullIcon size={13} weight="fill" />
          <WifiHighIcon size={13} weight="fill" />
          <BatteryFullIcon size={13} weight="fill" />
        </span>
      </div>

      <div className="flex items-center gap-3 border-b border-(--border-subtle) px-[18px] pt-[14px] pb-3">
        <CaretLeftIcon size={20} className="text-(--paper-dim)" />
        <Image src={avatarForHandle(previewHandle)} width={36} height={36} alt="" className="rounded-full" />
        <span className="flex-1 truncate text-[15px] font-semibold text-(--text)">{formatHandle(previewHandle)}</span>
        <span className="relative grid size-9 place-items-center rounded-full border border-(--accent)/50 text-(--focus)"><svg aria-hidden="true" viewBox="0 0 48 48" className="pointer-events-none absolute size-12 text-(--accent)">
          <circle cx="24" cy="24" fill="currentColor" r="18">
            <animate attributeName="r" values="17;23;17" dur="3.2s" repeatCount="indefinite" />
            <animate attributeName="opacity" values=".12;.52;.12" dur="3.2s" repeatCount="indefinite" />
          </circle>
        </svg><EyeIcon className="relative" size={17} weight="fill" /></span>
      </div>

      <div className="flex flex-col gap-[11px] px-4 pt-[18px]">
        <span
          className="self-center text-[12px] tracking-[0.12em] text-(--smoke) uppercase"
          style={{ fontFamily: "var(--font-lz-mono)" }}
        >
          today
        </span>
        <ChatBubble align="start">
          chai after class?
        </ChatBubble>
        <ChatBubble align="end">
          depends. are we splitting fries too?
        </ChatBubble>
        <ChatBubble align="start">obviously.</ChatBubble>
        <span className="flex self-start rounded-[20px] rounded-bl-[4px] border border-(--hairline) bg-(--surface) px-4 py-3.5 text-(--text-muted)"><svg aria-hidden="true" width="32" height="15" viewBox="0 0 32 15">
          {[5, 16, 27].map((x, i) => <circle key={x} cx={x} cy="10" r="3.4" fill="currentColor">
            <animate attributeName="cy" values="10;4;10;10" dur="1s" begin={`${i * .16}s`} repeatCount="indefinite" />
            <animate attributeName="opacity" values=".4;1;.4;.4" dur="1s" begin={`${i * .16}s`} repeatCount="indefinite" />
          </circle>)}
        </svg></span>
      </div>

      <div className="absolute right-0 bottom-0 left-0 flex items-center gap-[10px] border-t border-(--border-subtle) bg-(--fern-800) px-4 pt-3 pb-5">
        <div
          className="flex h-10 flex-1 items-center rounded-[20px] border border-(--border-strong) bg-(--fern-700) px-[14px] text-[13px] text-(--smoke)"
          style={{ fontFamily: "var(--font-lz-sans)" }}
        >
          say something…
        </div>
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-(--sand-500) text-(--accent-text)">
          <PaperPlaneTiltIcon size={18} weight="fill" />
        </span>
      </div>
    </div>
  );
}
