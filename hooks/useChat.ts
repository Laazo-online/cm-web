"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getChatSocket } from "@/lib/socket";
import { getMatchMessages } from "@/lib/chatApi";
import { buildReplyContent } from "@/lib/chatReply";
import type { Message, PitchCardData } from "@/lib/chatApi";

export interface ChatMessage extends Message {
  status: "sending" | "sent" | "error";
  clientMessageId?: string;
}

const TYPING_DEBOUNCE_MS = 2500;

function generateClientMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Web port of cm-app's hooks/useChat.ts, trimmed of RN-only concerns
// (MMKV chat cache — not needed since SSR already seeds the initial page
// and this hook doesn't need to survive an app-level cold start the way
// the mobile client does).
export function useChat(
  matchId: string,
  currentUserId: string,
  initial: {
    messages: Message[]; // newest-first, as returned by GET .../messages
    nextCursor: string | null;
    pitchCard: PitchCardData | null;
  },
) {
  // Server returns newest-first; the thread displays oldest-first.
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    [...initial.messages].reverse().map((m) => ({ ...m, status: "sent" as const })),
  );
  const [nextCursor, setNextCursor] = useState(initial.nextCursor);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [pitchCard] = useState(initial.pitchCard);
  const [otherTyping, setOtherTyping] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypingRef = useRef(false);
  const newestWatermarkRef = useRef<{ id: string; createdAt: string } | null>(
    initial.messages[0]
      ? { id: initial.messages[0].id, createdAt: initial.messages[0].createdAt }
      : null,
  );

  const resync = useCallback(async () => {
    if (!newestWatermarkRef.current) return;
    try {
      const page = await getMatchMessages(matchId, {
        since: `${newestWatermarkRef.current.id}|${newestWatermarkRef.current.createdAt}`,
      });

      if (page.hasMore) {
        // The reconnect gap exceeded cm-server's safety cap, so this delta
        // is truncated and can't be trusted — fall back to a normal fresh
        // page fetch instead of silently losing the messages that didn't
        // fit, per cm-server's documented hasMore contract.
        const fresh = await getMatchMessages(matchId, {});
        setMessages(
          [...fresh.messages].reverse().map((m) => ({ ...m, status: "sent" as const })),
        );
        setNextCursor(fresh.nextCursor ?? null);
        newestWatermarkRef.current = fresh.messages[0]
          ? { id: fresh.messages[0].id, createdAt: fresh.messages[0].createdAt }
          : newestWatermarkRef.current;
        return;
      }

      if (page.messages.length === 0) return;
      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const fresh = page.messages.filter((m) => !known.has(m.id));
        if (fresh.length === 0) return prev;
        const last = fresh[fresh.length - 1];
        newestWatermarkRef.current = { id: last.id, createdAt: last.createdAt };

        // A resync can be the only delivery path for an ack that was lost to
        // the same disconnect that triggered it — without reconciling against
        // still-pending optimistic entries here, a "sending" bubble would be
        // stuck forever alongside a duplicate "sent" one.
        let next = prev;
        const unmatchedFresh: typeof fresh = [];
        for (const msg of fresh) {
          if (msg.senderUserId === currentUserId) {
            const pendingIdx = next.findIndex(
              (m) =>
                m.status === "sending" &&
                m.senderUserId === currentUserId &&
                m.content === msg.content,
            );
            if (pendingIdx !== -1) {
              next = [...next];
              next[pendingIdx] = { ...msg, status: "sent" };
              continue;
            }
          }
          unmatchedFresh.push(msg);
        }
        return [...next, ...unmatchedFresh.map((m) => ({ ...m, status: "sent" as const }))];
      });
    } catch {
      // best-effort catch-up; the next reconnect or a manual reload retries
    }
  }, [matchId, currentUserId]);

  useEffect(() => {
    const socket = getChatSocket();
    if (socket.connected) socket.emit("room:join", { matchId });

    const handleConnect = () => {
      socket.emit("room:join", { matchId });
      resync();
    };

    const handleMessageNew = (payload: Message) => {
      if (payload.matchId !== matchId) return;
      if (
        !newestWatermarkRef.current ||
        payload.createdAt > newestWatermarkRef.current.createdAt
      ) {
        newestWatermarkRef.current = { id: payload.id, createdAt: payload.createdAt };
      }
      setMessages((prev) => {
        if (payload.senderUserId === currentUserId) {
          const pendingIdx = prev.findIndex(
            (m) =>
              m.status === "sending" &&
              m.senderUserId === currentUserId &&
              m.content === payload.content,
          );
          if (pendingIdx !== -1) {
            const next = [...prev];
            next[pendingIdx] = { ...payload, status: "sent" };
            return next;
          }
        }
        if (prev.some((m) => m.id === payload.id)) return prev;
        return [...prev, { ...payload, status: "sent" }];
      });
      if (payload.senderUserId !== currentUserId) setOtherTyping(false);
    };

    const handleMessageSent = (payload: {
      clientMessageId: string;
      messageId: string;
    }) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.clientMessageId === payload.clientMessageId
            ? { ...m, id: payload.messageId, status: "sent" as const }
            : m,
        ),
      );
    };

    const handleMessageError = (payload: { clientMessageId?: string }) => {
      setMessages((prev) => {
        if (payload.clientMessageId) {
          return prev.map((m) =>
            m.clientMessageId === payload.clientMessageId
              ? { ...m, status: "error" as const }
              : m,
          );
        }
        const idxFromEnd = [...prev].reverse().findIndex((m) => m.status === "sending");
        if (idxFromEnd === -1) return prev;
        const realIdx = prev.length - 1 - idxFromEnd;
        const next = [...prev];
        next[realIdx] = { ...next[realIdx], status: "error" };
        return next;
      });
    };

    const handleTypingStart = (payload: { matchId: string }) => {
      if (payload.matchId === matchId) setOtherTyping(true);
    };
    const handleTypingStop = (payload: { matchId: string }) => {
      if (payload.matchId === matchId) setOtherTyping(false);
    };

    socket.on("connect", handleConnect);
    socket.on("message:new", handleMessageNew);
    socket.on("message:sent", handleMessageSent);
    socket.on("message:error", handleMessageError);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("message:new", handleMessageNew);
      socket.off("message:sent", handleMessageSent);
      socket.off("message:error", handleMessageError);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (isTypingRef.current) {
        socket.emit("typing:stop", { matchId });
        isTypingRef.current = false;
      }
    };
  }, [matchId, currentUserId, resync]);

  const loadOlder = useCallback(async () => {
    if (!nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const page = await getMatchMessages(matchId, { cursor: nextCursor });
      setMessages((prev) => [
        ...[...page.messages].reverse().map((m) => ({ ...m, status: "sent" as const })),
        ...prev,
      ]);
      setNextCursor(page.nextCursor ?? null);
    } finally {
      setLoadingOlder(false);
    }
  }, [matchId, nextCursor, loadingOlder]);

  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const clientMessageId = generateClientMessageId();
      const content = replyTo
        ? buildReplyContent(replyTo.senderUserId, replyTo.content, trimmed)
        : trimmed;
      const optimistic: ChatMessage = {
        id: clientMessageId,
        matchId,
        senderUserId: currentUserId,
        content,
        createdAt: new Date().toISOString(),
        status: "sending",
        clientMessageId,
      };
      setMessages((prev) => [...prev, optimistic]);
      setReplyTo(null);
      const socket = getChatSocket();
      socket.emit("message", { matchId, clientMessageId, content });
      if (isTypingRef.current) {
        socket.emit("typing:stop", { matchId });
        isTypingRef.current = false;
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    },
    [matchId, currentUserId, replyTo],
  );

  const retryMessage = useCallback(
    (id: string) => {
      // The emit must happen outside the setMessages updater — React can
      // invoke a state updater more than once (guaranteed in Strict Mode
      // dev, possible in prod), and each invocation would emit a duplicate
      // "message" event with a distinct clientMessageId that cm-server has
      // no way to dedupe. Read from `messages` (already in scope) to find
      // what to retry, emit once, then apply a pure array transform.
      const msg = messages.find((m) => m.id === id);
      if (!msg) return;
      const clientMessageId = generateClientMessageId();
      getChatSocket().emit("message", { matchId, clientMessageId, content: msg.content });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, status: "sending" as const, clientMessageId, id: clientMessageId }
            : m,
        ),
      );
    },
    [matchId, messages],
  );

  const notifyTyping = useCallback(() => {
    const socket = getChatSocket();
    if (!isTypingRef.current) {
      socket.emit("typing:start", { matchId });
      isTypingRef.current = true;
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing:stop", { matchId });
      isTypingRef.current = false;
    }, TYPING_DEBOUNCE_MS);
  }, [matchId]);

  return {
    messages,
    pitchCard,
    otherTyping,
    nextCursor,
    loadingOlder,
    loadOlder,
    sendMessage,
    retryMessage,
    replyTo,
    setReplyTo,
    notifyTyping,
  };
}
