import { BatteryFullIcon } from "@phosphor-icons/react/dist/ssr/BatteryFull";
import { CaretLeftIcon } from "@phosphor-icons/react/dist/ssr/CaretLeft";
import { CellSignalFullIcon } from "@phosphor-icons/react/dist/ssr/CellSignalFull";
import { DotsThreeIcon } from "@phosphor-icons/react/dist/ssr/DotsThree";
import { MaskHappyIcon } from "@phosphor-icons/react/dist/ssr/MaskHappy";
import { PaperPlaneTiltIcon } from "@phosphor-icons/react/dist/ssr/PaperPlaneTilt";
import { WifiHighIcon } from "@phosphor-icons/react/dist/ssr/WifiHigh";
import { ChatBubble } from "./ChatBubble";
import { TypingIndicator } from "./TypingIndicator";

/** The iPhone-style chat preview shown beside the hero copy. */
export function PhonePreview() {
  return (
    <div
      className="relative h-[604px] w-[296px] max-w-full overflow-hidden rounded-[44px] border border-(--border-strong) bg-(--fern-800)"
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
        <span className="inline-flex h-[38px] w-[38px] flex-none items-center justify-center rounded-full bg-(--fern-600) text-[18px] text-(--sand-300)">
          <MaskHappyIcon size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <div
            className="text-[15px] font-semibold text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            @velvetfox
          </div>
          <div
            className="text-[11px] text-(--text-faint)"
            style={{ fontFamily: "var(--font-lz-mono)" }}
          >
            still anonymous
          </div>
        </div>
        <DotsThreeIcon size={20} className="text-(--paper-dim)" />
      </div>

      <div className="flex flex-col gap-[11px] px-4 pt-[18px]">
        <span
          className="self-center text-[10px] tracking-[0.12em] text-(--smoke) uppercase"
          style={{ fontFamily: "var(--font-lz-mono)" }}
        >
          today
        </span>
        <ChatBubble align="start">
          honestly the library at 2am hits different
        </ChatBubble>
        <ChatBubble align="end">
          every single time. what are you studying?
        </ChatBubble>
        <ChatBubble align="start">lit. you?</ChatBubble>
        <TypingIndicator />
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
