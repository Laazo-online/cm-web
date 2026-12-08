"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import type { ChatMessage } from "@/hooks/useChat";
import type { PitchCardData } from "@/lib/chatApi";
import { isSameCalendarDay } from "@/lib/chatTime";
import { TypingDots } from "./TypingDots";
import { MessageBubble } from "./MessageBubble";
import { PitchCard } from "./PitchCard";
import { LocalTime, useLocalCalendar } from "./LocalTime";

export function MessageList({
  messages,
  pitchCard,
  currentUserId,
  otherDisplayHandle,
  nextCursor,
  loadingOlder,
  otherTyping,
  onLoadOlder,
  onReply,
  onRetry,
  historyError,
  onSeen,
  intro,
  hiddenMessageId,
}: {
  messages: ChatMessage[];
  pitchCard: PitchCardData | null;
  currentUserId: string;
  otherDisplayHandle: string;
  nextCursor: string | null;
  loadingOlder: boolean;
  otherTyping: boolean;
  onLoadOlder: () => void;
  onReply: (message: ChatMessage) => void;
  onRetry: (id: string) => void;
  historyError: string | null;
  onSeen: (at: string) => void;
  intro?: ReactNode;
  hiddenMessageId?: string;
}) {
  const local = useLocalCalendar(),
    container = useRef<HTMLDivElement>(null),
    nearBottom = useRef(true),
    first = useRef(true);
  const previous = useRef<{ oldest?: string; newest?: string; height: number }>(
    { height: 0 },
  );
  const reportSeen = () => {
    if (
      !nearBottom.current ||
      document.visibilityState !== "visible" ||
      !document.hasFocus()
    )
      return;
    const latest = messages.findLast(
      (m) => m.status === "sent" && m.senderUserId !== currentUserId,
    );
    if (latest) onSeen(latest.createdAt);
  };
  const reportRef = useRef(reportSeen);
  useEffect(() => {
    reportRef.current = reportSeen;
  });
  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    const oldest = messages[0]?.id,
      newest = messages.at(-1)?.id,
      old = previous.current;
    if (first.current) {
      el.scrollTop = el.scrollHeight;
      first.current = false;
    } else if (old.oldest && oldest !== old.oldest && newest === old.newest)
      el.scrollTop += el.scrollHeight - old.height;
    else if (nearBottom.current) el.scrollTop = el.scrollHeight;
    previous.current = { oldest, newest, height: el.scrollHeight };
  }, [
    messages,
    otherTyping,
    local,
    loadingOlder,
    historyError,
    intro,
    hiddenMessageId,
  ]);
  useEffect(() => {
    reportRef.current();
  }, [messages, local]);
  useEffect(() => {
    const report = () => reportRef.current();
    window.addEventListener("focus", report);
    document.addEventListener("visibilitychange", report);
    return () => {
      window.removeEventListener("focus", report);
      document.removeEventListener("visibilitychange", report);
    };
  }, []);
  return (
    <div
      ref={container}
      role="region"
      aria-label="Conversation messages"
      onScroll={() => {
        const el = container.current;
        if (!el) return;
        nearBottom.current =
          el.scrollHeight - el.scrollTop - el.clientHeight < 100;
        reportRef.current();
      }}
      className="lz-scrollbar h-full overflow-y-auto px-4 py-5 sm:px-6 xl:px-[max(24px,calc((100%-800px)/2))]"
    >
      {nextCursor && (
        <button
          className="mb-4 w-full rounded-xl border border-(--border-subtle) p-3 text-sm text-(--paper-dim) disabled:opacity-50"
          disabled={loadingOlder}
          onClick={onLoadOlder}
        >
          {loadingOlder
            ? "Loading older messages…"
            : historyError
              ? "Retry older messages"
              : "Load older messages"}
        </button>
      )}
      {historyError && (
        <p role="alert" className="mb-4 text-sm text-(--paper-dim)">
          {historyError}
        </p>
      )}
      {!nextCursor && pitchCard && <PitchCard pitch={pitchCard} />}
      {!nextCursor && intro}
      <div className="flex flex-col gap-2.5">
        {messages
          .filter((m) => m.id !== hiddenMessageId)
          .map((message, index, visible) => (
            <div key={message.id}>
              {(index === 0 ||
                !isSameCalendarDay(
                  visible[index - 1].createdAt,
                  message.createdAt,
                  local,
                )) && (
                <div className="mb-3 flex justify-center">
                  <span className="rounded-full border border-(--border-subtle) px-3.5 py-1.25 text-[11px] uppercase tracking-widest text-(--smoke-dim)">
                    <LocalTime value={message.createdAt} kind="divider" />
                  </span>
                </div>
              )}
              <MessageBubble
                message={message}
                isOwn={message.senderUserId === currentUserId}
                currentUserId={currentUserId}
                otherDisplayHandle={otherDisplayHandle}
                onReply={() => onReply(message)}
                onRetry={() => onRetry(message.id)}
              />
            </div>
          ))}
        {otherTyping && (
          <div role="status" className="mt-2.5 flex w-fit items-center rounded-[20px] rounded-bl-[4px] border border-(--hairline) bg-(--surface) px-4 py-3.5 text-(--text-faint)">
            <span className="sr-only">Typing</span><TypingDots />
          </div>
        )}
      </div>
    </div>
  );
}
