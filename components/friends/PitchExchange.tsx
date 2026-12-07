import { PitchPanel } from "@/components/chat/PitchCard";

export function PitchExchange({ pitchTitle, pitch, replyLabel, reply, onReply }: {
  pitchTitle: string;
  pitch: string | null;
  replyLabel: string;
  reply: string | null;
  onReply?: () => void;
}) {
  const bubble = "flex max-w-[86%] flex-col gap-1.5 self-end rounded-[22px] rounded-br-[10px] border border-(--accent)/[0.322] bg-(--accent)/[0.141] px-4 py-[13px] text-left";
  const content = <>
    <span className="font-mono text-[9px] tracking-[1.8px] text-(--focus) uppercase">{replyLabel}</span>
    <span className="whitespace-pre-wrap text-sm leading-[21px] text-(--text)">{reply}</span>
  </>;
  return (
    <div className="flex flex-col items-start [overflow-wrap:anywhere]">
      {pitch !== null && <PitchPanel title={pitchTitle} pitch={pitch} />}
      {reply !== null && (onReply ? (
        <button type="button" title="Reply to opening message" onClick={onReply}
          aria-label={`Reply to opening message: ${reply}`}
          className={`${bubble} ${pitch !== null ? "-mt-2" : ""}`}>{content}</button>
      ) : (
        <div className={`${bubble} ${pitch !== null ? "-mt-2" : ""}`}>{content}</div>
      ))}
    </div>
  );
}
