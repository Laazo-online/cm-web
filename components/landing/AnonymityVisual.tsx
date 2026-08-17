import { EyeClosedIcon } from "@phosphor-icons/react/dist/ssr/EyeClosed";
import { MaskHappyIcon } from "@phosphor-icons/react/dist/ssr/MaskHappy";
import { ChatBubble } from "./ChatBubble";
import { InfoCard } from "./InfoCard";

/** The chat-preview card for the "01 · Anonymity" section. */
export function AnonymityVisual() {
  return (
    <InfoCard>
      <div className="flex items-center gap-4">
        <span className="inline-flex h-14 w-14 flex-none items-center justify-center rounded-full bg-(--fern-600) text-[26px] text-(--sand-300)">
          <MaskHappyIcon size={26} />
        </span>
        <div>
          <div
            className="text-[18px] font-semibold text-(--sand-300)"
            style={{ fontFamily: "var(--font-lz-sans)" }}
          >
            @velvetfox
          </div>
          <div
            className="text-[13px] text-(--smoke)"
            style={{ fontFamily: "var(--font-lz-mono)" }}
          >
            someone at your school
          </div>
        </div>
      </div>

      <ChatBubble align="start" size="comfortable">
        honestly the library at 2am hits different
      </ChatBubble>
      <ChatBubble align="end" size="comfortable">
        every single time. what are you studying?
      </ChatBubble>

      <div className="flex items-center gap-[10px] border-t border-(--border-subtle) pt-[6px]">
        <EyeClosedIcon size={18} className="text-(--period)" />
        <span
          className="text-[13px] tracking-[0.04em] text-(--smoke)"
          style={{ fontFamily: "var(--font-lz-mono)" }}
        >
          still anonymous · reveal when you both want to
        </span>
      </div>
    </InfoCard>
  );
}
