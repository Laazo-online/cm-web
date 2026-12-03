"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { getChatSocket, reconnectChatSocket } from "@/lib/socket";
import { ChatController, type ChatMessage } from "@/lib/chatRecovery";
import { FriendSocketAdapter } from "@/lib/friendSocket";
import {
  getFriendMessages,
  getFriendPitch,
  type FriendPitch,
} from "@/lib/friendChatApi";
import { buildReplyContent } from "@/lib/chatReply";
import { markRead } from "@/lib/readState";
import { useAccountGeneration } from "./useAccountGeneration";
export function useFriendChat(
  subject: string,
  id: string,
  enabled: boolean,
  revoke: () => void,
  invalidate: () => void,
) {
  const generation = useAccountGeneration(subject);
  const [owner] = useState(
    () =>
      new ChatController(
        id,
        subject,
        { messages: [], nextCursor: null },
        {
          fetchPage: (opts) => getFriendMessages(subject, id, opts),
          onReadError: (e) => {
            const status = (e as { status?: number })?.status;
            if ([401, 403, 409].includes(status ?? 0)) revoke();
            else if (status === 404) invalidate();
          },
        },
      ),
  );
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.snapshot,
  );
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null),
    [sendError, setSendError] = useState<string | null>(null);
  const [pitch, setPitch] = useState<FriendPitch | null>(null),
    [pitchError, setPitchError] = useState<string | null>(null),
    [pitchLoading, setPitchLoading] = useState(false),
    [pitchVersion, setPitchVersion] = useState(0);
  useEffect(() => {
    if (!enabled || generation !== authGeneration()) return;
    let active = true;
    const current = () => active && generation === authGeneration();
    const adapter = new FriendSocketAdapter(getChatSocket(), id, subject),
      stop = owner.start(adapter, current);
    const refresh = () => {
      if (!current() || document.visibilityState !== "visible") return;
      if (!getChatSocket().connected) reconnectChatSocket();
      else if (!owner.snapshot().canSend) owner.join();
      void owner.sync();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    void Promise.resolve().then(() => {
      if (current()) void owner.sync();
    });
    return () => {
      stop();
      active = false;
      adapter.dispose();
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled, generation, id, subject, owner]);
  useEffect(() => {
    if (!enabled || generation !== authGeneration()) return;
    let active = true;
    const current = () => active && generation === authGeneration();
    void Promise.resolve().then(async () => {
      if (!current()) return;
      setPitchLoading(true);
      setPitchError(null);
      try {
        const value = await getFriendPitch(subject, id);
        if (current()) setPitch(value);
      } catch (e) {
        if (current()) {
          const status = (e as { status?: number })?.status;
          if ([401, 403, 409].includes(status ?? 0)) revoke();
          else if (status === 404) invalidate();
          setPitchError(
            e instanceof Error
              ? e.message
              : "Could not load the Friends profile.",
          );
        }
      } finally {
        if (current()) setPitchLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [enabled, generation, id, subject, pitchVersion, revoke, invalidate]);
  const sendMessage = (text: string) => {
    if (!enabled || generation !== authGeneration() || !text.trim())
      return false;
    const content = replyTo
      ? buildReplyContent(replyTo.senderUserId, replyTo.content, text.trim())
      : text.trim();
    if (content.length > 2000) {
      setSendError(
        "Message including its quote must be at most 2000 characters. Shorten it or cancel the reply.",
      );
      return false;
    }
    if (!owner.send(content)) {
      setSendError(
        "Chat is not ready to send. Reconnect and try again; your draft is kept.",
      );
      return false;
    }
    setSendError(null);
    setReplyTo(null);
    return true;
  };
  const markSeen = useCallback(
    (at: string) => {
      if (
        enabled &&
        generation === authGeneration() &&
        document.visibilityState === "visible"
      )
        markRead(subject, id, at, "friends");
    },
    [enabled, generation, subject, id],
  );
  const reconnect = () => {
    if (!enabled || generation !== authGeneration()) return;
    if (getChatSocket().connected) owner.join();
    else reconnectChatSocket();
  };
  return {
    ...state,
    canSend: enabled && state.canSend,
    pitch,
    pitchError,
    pitchLoading,
    refreshPitch: () => setPitchVersion((v) => v + 1),
    replyTo,
    setReplyTo,
    sendError,
    sendMessage,
    markSeen,
    reconnect,
    loadOlder: owner.older,
    retryMessage: owner.retry,
    notifyTyping: owner.notifyTyping,
    stopTyping: owner.stopTyping,
    resync: owner.sync,
  };
}
