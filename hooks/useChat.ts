"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { getChatSocket, reconnectChatSocket } from "@/lib/socket";
import {
  getMatchMessages,
  type Message,
  type PitchCardData,
} from "@/lib/chatApi";
import { ChatController, type ChatMessage } from "@/lib/chatRecovery";
import { buildReplyContent } from "@/lib/chatReply";
import { markRead } from "@/lib/readState";
import { useAccountGeneration } from "./useAccountGeneration";
export type { ChatMessage } from "@/lib/chatRecovery";

export function useChat(
  matchId: string,
  currentUserId: string,
  initial: {
    messages: Message[];
    nextCursor: string | null;
    pitchCard: PitchCardData | null;
  },
) {
  const generation = useAccountGeneration(currentUserId);
  const [owner] = useState(
    () =>
      new ChatController(matchId, currentUserId, initial, {
        fetchPage: (options) => getMatchMessages(matchId, options),
      }),
  );
  const snapshot = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.snapshot,
  );
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const current = () => active && generation === authGeneration();
    const stop = owner.start(getChatSocket(), current);
    const refresh = () => {
      if (current() && document.visibilityState === "visible") {
        if (getChatSocket().connected && !owner.snapshot().canSend) owner.join();
        void owner.sync();
      }
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    const catchUp = window.setInterval(() => {
      if (navigator.onLine && !owner.snapshot().syncing && !getChatSocket().connected)
        refresh();
    }, 60_000);
    return () => {
      stop();
      active = false;
      window.clearInterval(catchUp);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [owner, generation]);
  const sendMessage = useCallback(
    async (text: string) => {
      if (generation !== authGeneration()) return false;
      const trimmed = text.trim(),
        content = replyTo
          ? buildReplyContent(replyTo.senderUserId, replyTo.content, trimmed)
          : trimmed;
      if (content.length > 2000) {
        setSendError(
          "Message including its quote must be at most 2000 characters. Shorten it or cancel the reply.",
        );
        return false;
      }
      if (!(await owner.sendWhenReady(content, reconnectChatSocket))) {
        setSendError(
          "Chat is not ready to send. Reconnect and try again; your draft is kept.",
        );
        return false;
      }
      setSendError(null);
      setReplyTo(null);
      return true;
    },
    [owner, generation, replyTo],
  );
  const markSeen = useCallback(
    (at: string) => {
      if (
        generation === authGeneration() &&
        document.visibilityState === "visible"
      )
        markRead(currentUserId, matchId, at);
    },
    [generation, currentUserId, matchId],
  );
  const reconnect = () => {
    if (generation !== authGeneration()) return;
    if (getChatSocket().connected) owner.join();
    else reconnectChatSocket();
  };
  return {
    ...snapshot,
    pitchCard: initial.pitchCard,
    replyTo,
    setReplyTo,
    sendError,
    sendMessage,
    markSeen,
    reconnect,
    markEnded: owner.markEnded,
    loadOlder: owner.older,
    retryMessage: owner.retry,
    notifyTyping: owner.notifyTyping,
    stopTyping: owner.stopTyping,
    resync: owner.sync,
  };
}
