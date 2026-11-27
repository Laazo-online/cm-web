"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getChatSocket } from "@/lib/socket";
import { getMatches, getMe } from "@/lib/matchesApi";
import { getMatchMessages } from "@/lib/chatApi";
import { getReadState, markRead, clearMatchRead } from "@/lib/readState";
import type {
  AdmissionStatus,
  MatchListItem,
  MatchPreview,
  Me,
} from "@/lib/matchesApi";

const TYPING_OTHER_TIMEOUT_MS = 7000;

interface MessageNewPayload {
  id: string;
  matchId: string;
  senderUserId: string;
  content: string;
  createdAt: string;
}

interface MatchEndedPayload {
  matchId: string;
}

// Web port of cm-app's hooks/useMatches.ts, trimmed of RN-only concerns
// (AsyncStorage cold-start cache — SSR already solves that here; MMKV
// reveal-status cache — not needed since this list doesn't show reveal
// state). See the design doc's Matches list pane section.
export function useMatches(
  currentUserId: string,
  initial: {
    matches: MatchListItem[];
    waitlisted: boolean;
    admissionStatus: AdmissionStatus;
    me: Me;
  },
) {
  const [account, setAccount] = useState(initial.me);
  const [matches, setMatches] = useState<MatchListItem[]>(initial.matches);
  const [waitlisted, setWaitlisted] = useState(initial.waitlisted);
  const [admissionStatus, setAdmissionStatus] = useState<AdmissionStatus>(
    initial.admissionStatus,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previews, setPreviews] = useState<Record<string, MatchPreview>>({});
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const [lastReadAt, setLastReadAt] = useState<Record<string, string>>(() =>
    getReadState(currentUserId),
  );

  const matchIdsRef = useRef<string[]>(initial.matches.map((m) => m.id));
  const typingTimersRef = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );
  const missedLiveUpdatesRef = useRef(false);
  const loadInFlightRef = useRef(false);
  const accountReloadPendingRef = useRef(false);

  const joinRooms = useCallback(() => {
    const socket = getChatSocket();
    if (!socket.connected) return;
    for (const id of matchIdsRef.current) {
      socket.emit("room:join", { matchId: id });
    }
  }, []);

  const load = useCallback(async (): Promise<void> => {
    if (loadInFlightRef.current) return;
    loadInFlightRef.current = true;
    do {
      accountReloadPendingRef.current = false;
      setLoading(true);
      setError(null);
      try {
        const [matchesPage, me] = await Promise.all([getMatches(), getMe()]);
        setAccount(me);
        setMatches(matchesPage.matches);
        setWaitlisted(me.waitlisted);
        setAdmissionStatus(me.admissionStatus);
        matchIdsRef.current = matchesPage.matches.map((m) => m.id);
        joinRooms();
        setLastReadAt(getReadState(currentUserId));

        const results = await Promise.all(
          matchesPage.matches.map(async (m) => {
            const page = await getMatchMessages(m.id, { limit: 1 }).catch(
              () => null,
            );
            return { id: m.id, latest: page?.messages[0] ?? null };
          }),
        );
        setPreviews((prev) => {
          const next = { ...prev };
          for (const r of results) {
            if (!r.latest) continue;
            next[r.id] = {
              content: r.latest.content,
              senderUserId: r.latest.senderUserId,
              createdAt: r.latest.createdAt,
            };
          }
          return next;
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load matches.");
      } finally {
        setLoading(false);
      }
    } while (accountReloadPendingRef.current);
    loadInFlightRef.current = false;
  }, [joinRooms, currentUserId]);

  useEffect(() => {
    const updated = () => {
      if (loadInFlightRef.current) accountReloadPendingRef.current = true;
      else void load();
    };
    window.addEventListener("cm-account-updated", updated);
    return () => {
      accountReloadPendingRef.current = false;
      window.removeEventListener("cm-account-updated", updated);
    };
  }, [load]);

  useEffect(() => {
    const socket = getChatSocket();
    const timers = typingTimersRef.current;

    const handleConnect = () => {
      joinRooms();
      if (missedLiveUpdatesRef.current) {
        missedLiveUpdatesRef.current = false;
        load();
      }
    };
    const handleDisconnect = () => {
      missedLiveUpdatesRef.current = true;
    };
    const handleMatchFound = () => load();
    const handleMessageNew = (payload: MessageNewPayload) => {
      if (!matchIdsRef.current.includes(payload.matchId)) return;
      setPreviews((prev) => ({
        ...prev,
        [payload.matchId]: {
          content: payload.content,
          senderUserId: payload.senderUserId,
          createdAt: payload.createdAt,
        },
      }));
      if (payload.senderUserId !== currentUserId) {
        const timer = typingTimersRef.current.get(payload.matchId);
        if (timer) {
          clearTimeout(timer);
          typingTimersRef.current.delete(payload.matchId);
        }
        setTyping((prev) =>
          prev[payload.matchId] ? { ...prev, [payload.matchId]: false } : prev,
        );
      }
    };
    const handleTypingStart = (payload: { matchId: string }) => {
      setTyping((prev) => ({ ...prev, [payload.matchId]: true }));
      const existing = typingTimersRef.current.get(payload.matchId);
      if (existing) clearTimeout(existing);
      typingTimersRef.current.set(
        payload.matchId,
        setTimeout(() => {
          typingTimersRef.current.delete(payload.matchId);
          setTyping((prev) => ({ ...prev, [payload.matchId]: false }));
        }, TYPING_OTHER_TIMEOUT_MS),
      );
    };
    const handleTypingStop = (payload: { matchId: string }) => {
      const existing = typingTimersRef.current.get(payload.matchId);
      if (existing) {
        clearTimeout(existing);
        typingTimersRef.current.delete(payload.matchId);
      }
      setTyping((prev) => ({ ...prev, [payload.matchId]: false }));
    };
    const handleMatchEnded = (payload: MatchEndedPayload) => {
      setMatches((prev) => prev.filter((m) => m.id !== payload.matchId));
      matchIdsRef.current = matchIdsRef.current.filter(
        (id) => id !== payload.matchId,
      );
      setPreviews((prev) => {
        if (!(payload.matchId in prev)) return prev;
        const next = { ...prev };
        delete next[payload.matchId];
        return next;
      });
      clearMatchRead(currentUserId, payload.matchId);
      setLastReadAt((prev) => {
        if (!(payload.matchId in prev)) return prev;
        const next = { ...prev };
        delete next[payload.matchId];
        return next;
      });
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("match:found", handleMatchFound);
    socket.on("message:new", handleMessageNew);
    socket.on("typing:start", handleTypingStart);
    socket.on("typing:stop", handleTypingStop);
    socket.on("match:ended", handleMatchEnded);

    if (socket.connected) joinRooms();

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("match:found", handleMatchFound);
      socket.off("message:new", handleMessageNew);
      socket.off("typing:start", handleTypingStart);
      socket.off("typing:stop", handleTypingStop);
      socket.off("match:ended", handleMatchEnded);
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, [joinRooms, load, currentUserId]);

  const refresh = useCallback(() => {
    const socket = getChatSocket();
    const needsReload = !socket.connected || missedLiveUpdatesRef.current;
    if (!needsReload) return;
    missedLiveUpdatesRef.current = false;
    load();
  }, [load]);

  const markSeen = useCallback(
    (matchId: string) => {
      const at = previews[matchId]?.createdAt ?? new Date().toISOString();
      markRead(currentUserId, matchId, at);
      setLastReadAt((prev) => ({ ...prev, [matchId]: at }));
    },
    [currentUserId, previews],
  );

  const unread = useMemo(() => {
    const result: Record<string, boolean> = {};
    for (const match of matches) {
      const preview = previews[match.id];
      if (!preview || preview.senderUserId === currentUserId) continue;
      const readAt = lastReadAt[match.id];
      result[match.id] =
        !readAt ||
        new Date(preview.createdAt).getTime() > new Date(readAt).getTime();
    }
    return result;
  }, [matches, previews, lastReadAt, currentUserId]);

  return {
    account,
    matches,
    loading,
    error,
    waitlisted,
    admissionStatus,
    previews,
    typing,
    unread,
    markSeen,
    reload: load,
    refresh,
  };
}
