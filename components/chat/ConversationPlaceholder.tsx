import { Wordmark } from "@/components/landing/Wordmark";
import { CupidPath } from "@/components/matches/CupidPath";

export function ConversationPlaceholder() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="w-full text-center">
        <CupidPath />
        <h1 className="px-6 text-[clamp(54px,6.5vw,86px)] leading-none tracking-tight text-(--sand-300)">
          <Wordmark animated dotDelayMs={640} />
        </h1>
      </div>
    </div>
  );
}
