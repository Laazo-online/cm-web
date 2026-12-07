"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { getChatSocket } from "@/lib/socket";
import { authGeneration } from "@/lib/authLifecycle";
import {
  getMatches,
  getMe,
  type MatchListItem,
  type MatchPreview,
  type Me,
} from "@/lib/matchesApi";
import { getMatchMessages } from "@/lib/chatApi";
import { validMessage } from "@/lib/chatRecovery";
import { newerPreview } from "@/lib/matchRecovery";
import { getReadState, clearMatchRead } from "@/lib/readState";
import { useAccountGeneration } from "./useAccountGeneration";
import { matchPreviewCache } from "@/lib/pageCache";

const NO_PREVIEWS: Record<string, MatchPreview> = {};
const subscribeToNothing = () => () => {};

export function useMatches(
  currentUserId: string,
  initial: {
    matches: MatchListItem[];
    nextCursor: string | null;
    me: Me;
  },
) {
  const [justMatched, setJustMatched] = useState(false);
  const generation = useAccountGeneration(currentUserId);
  const retainedPreviews = useSyncExternalStore(
    subscribeToNothing,
    () => matchPreviewCache.read(currentUserId, generation),
    () => undefined,
  );
  const [account, setAccount] = useState(initial.me),
    [matches, setMatches] = useState(initial.matches),
    [ready, setReady] = useState(initial.nextCursor === null);
  const [loading, setLoading] = useState(false),
    [error, setError] = useState<string | null>(null),
    [previewError, setPreviewError] = useState<string | null>(null);
  const [livePreviews, setPreviews] = useState<Record<string, MatchPreview> | null>(null),
    [typing, setTyping] = useState<Record<string, boolean>>({}),
    [lastReadAt, setLastReadAt] = useState<Record<string, string>>({});
  const matchIds = useRef(initial.matches.map((m) => m.id)),
    typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const lifetime = useRef<{
    current: () => boolean;
    flight: boolean;
    again: boolean;
    revision: number;
  } | null>(null);
  const previews = livePreviews ?? retainedPreviews ?? NO_PREVIEWS;
  const previewRef = useRef(previews);
  useEffect(() => {
    previewRef.current = previews;
  }, [previews]);
  const joinedRooms = useRef(new Set<string>());
  const joinRooms = useCallback(() => {
    const socket = getChatSocket();
    if (!socket.connected || !lifetime.current?.current()) return;
    for (const matchId of matchIds.current)
      if (!joinedRooms.current.has(matchId)) socket.emit("room:join", { matchId });
  }, []);
  const load = useCallback(async (seed?: { matches: MatchListItem[]; me: Me }) => {
    const owner = lifetime.current;
    if (!owner?.current()) return;
    if (owner.flight) {
      owner.again = true;
      return;
    }
    owner.flight = true;
    try {
      do {
        owner.again = false;
        const revision = owner.revision;
        setLoading(true);
        setError(null);
        setPreviewError(null);
        try {
          const [page, me] = seed
            ? [seed, seed.me]
            : await Promise.all([getMatches(owner.current), getMe()]);
          seed = undefined;
          if (!owner.current()) return;
          if (revision !== owner.revision) {
            owner.again = true;
            continue;
          }
          if (me.id !== currentUserId || !["active", "paused"].includes(me.status))
            throw Object.assign(Error("Your account is unavailable. Refresh your account."), { status: 403 });
          setAccount(me);
          setMatches(page.matches);
          setReady(true);
          matchIds.current = page.matches.map((m) => m.id);
          joinRooms();
          setLastReadAt(getReadState(currentUserId));
          const before = previewRef.current;
          const latest = await Promise.all(
            page.matches.map(async (match) => {
              try {
                const history = await getMatchMessages(match.id, { limit: 1 });
                if (
                  !history ||
                  !Array.isArray(history.messages) ||
                  !history.messages.every((m) => validMessage(m, match.id))
                )
                  throw Error("Invalid preview");
                return {
                  id: match.id,
                  message: history.messages[0],
                  failed: false,
                };
              } catch {
                return { id: match.id, message: null, failed: true };
              }
            }),
          );
          if (!owner.current() || revision !== owner.revision) continue;
          if (latest.some((row) => row.failed))
            setPreviewError(
              "Some message previews could not be refreshed. Unread indicators may be out of date.",
            );
          setPreviews((live) => {
            const previous = live ?? before;
            const next = { ...previous };
            for (const row of latest) {
              if (!matchIds.current.includes(row.id)) continue;
              if (row.message)
                next[row.id] = newerPreview(next[row.id], row.message);
              else if (!row.failed && next[row.id] === before[row.id])
                delete next[row.id];
            }
            for (const id of Object.keys(next))
              if (!matchIds.current.includes(id)) delete next[id];
            return next;
          });
        } catch (err) {
          if (owner.current() && revision === owner.revision) {
            if (err instanceof Error && "status" in err &&
              [401, 403, 404, 409].includes(Number(err.status))) {
              matchPreviewCache.clear();
              matchIds.current = [];
              setMatches([]);
              setReady(false);
              setPreviews(NO_PREVIEWS);
            }
            setError(
              err instanceof Error ? err.message : "Could not load matches.",
            );
          }
        }
      } while (owner.current() && owner.again);
    } finally {
      owner.flight = false;
      if (owner.current()) setLoading(false);
    }
  }, [currentUserId, joinRooms]);
  const initialRef = useRef(initial);
  const initialGeneration = useRef(generation);
  const reload = useCallback(() => load(), [load]);
  useEffect(() => {
    let active = true;
    const owner = {
      current: () => active && generation === authGeneration(),
      flight: false,
      again: false,
      revision: 0,
    };
    lifetime.current = owner;
    const socket = getChatSocket(),
      timers = typingTimers.current;
    const clearTyping = () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      setTyping({});
    };
    const connected = () => {
      if (owner.current()) {
        owner.revision++;
        void load();
      }
    };
    const disconnected = () => {
      joinedRooms.current.clear();
      owner.revision++;
      if (owner.current()) clearTyping();
    };
    const found = () => {
      if (owner.current()) {
        owner.revision++;
        void load();
      }
    };
    const datingMatchFound = () => {
      if (!owner.current()) return;
      setJustMatched(true);
      found();
    };
    const message = (payload: unknown) => {
      if (!owner.current() || !payload || typeof payload !== "object") return;
      const matchId = (payload as { matchId: string }).matchId;
      if (
        !matchIds.current.includes(matchId) ||
        !validMessage(payload, matchId)
      )
        return;
      setPreviews((live) => {
        const prev = live ?? previewRef.current;
        return {
          ...prev,
          [matchId]: newerPreview(prev[matchId], payload),
        };
      });
      if (payload.senderUserId !== currentUserId) {
        const timer = timers.get(matchId);
        if (timer) clearTimeout(timer);
        timers.delete(matchId);
        setTyping((prev) => ({ ...prev, [matchId]: false }));
      }
    };
    const stopTyping = (payload: { matchId: string; userId: string }) => {
      if (
        !owner.current() ||
        !payload ||
        !payload.userId ||
        payload.userId === currentUserId ||
        !matchIds.current.includes(payload.matchId)
      )
        return;
      const timer = timers.get(payload.matchId);
      if (timer) clearTimeout(timer);
      timers.delete(payload.matchId);
      setTyping((prev) => ({ ...prev, [payload.matchId]: false }));
    };
    const startTyping = (payload: { matchId: string; userId: string }) => {
      if (
        !owner.current() ||
        !socket.connected ||
        !payload ||
        !payload.userId ||
        payload.userId === currentUserId ||
        !matchIds.current.includes(payload.matchId)
      )
        return;
      stopTyping(payload);
      setTyping((prev) => ({ ...prev, [payload.matchId]: true }));
      timers.set(
        payload.matchId,
        setTimeout(() => {
          if (owner.current()) stopTyping(payload);
        }, 7000),
      );
    };
    const ended = (payload: { matchId: string }) => {
      if (
        !owner.current() ||
        !payload ||
        !matchIds.current.includes(payload.matchId)
      )
        return;
      owner.revision++;
      matchIds.current = matchIds.current.filter(
        (id) => id !== payload.matchId,
      );
      setMatches((prev) => prev.filter((m) => m.id !== payload.matchId));
      setPreviews((live) => {
        const prev = live ?? previewRef.current;
        const next = { ...prev };
        delete next[payload.matchId];
        return next;
      });
      const timer = timers.get(payload.matchId);
      if (timer) clearTimeout(timer);
      timers.delete(payload.matchId);
      setTyping((prev) => {
        const next = { ...prev };
        delete next[payload.matchId];
        return next;
      });
      clearMatchRead(currentUserId, payload.matchId);
      void load();
    };
    const refresh = () => {
      if (owner.current() && document.visibilityState === "visible")
        void load();
    };
    const read = () => {
      if (owner.current()) setLastReadAt(getReadState(currentUserId));
    };
    const catchUp = window.setInterval(() => {
      if (navigator.onLine && !owner.flight) refresh();
    }, 60_000);
    const joined = (p: { matchId?: string }) => {
      if (owner.current() && p?.matchId && matchIds.current.includes(p.matchId)) joinedRooms.current.add(p.matchId);
    };
    joinedRooms.current.clear();
    socket.on("room:joined", joined);
    socket.on("connect", connected);
    socket.on("disconnect", disconnected);
    socket.on("match:found", datingMatchFound);
    socket.on("event:match_found", found);
    socket.on("message:new", message);
    socket.on("typing:start", startTyping);
    socket.on("typing:stop", stopTyping);
    socket.on("match:ended", ended);
    window.addEventListener("cm-account-updated", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("cm-chat-seen", read);
    window.addEventListener("storage", read);
    read();
    const seed = initialRef.current;
    void load(seed.nextCursor === null && generation === initialGeneration.current ? seed : undefined);
    return () => {
      active = false;
      window.clearInterval(catchUp);
      owner.again = false;
      socket.off("room:joined", joined);
      socket.off("connect", connected);
      socket.off("disconnect", disconnected);
      socket.off("match:found", datingMatchFound);
      socket.off("event:match_found", found);
      socket.off("message:new", message);
      socket.off("typing:start", startTyping);
      socket.off("typing:stop", stopTyping);
      socket.off("match:ended", ended);
      window.removeEventListener("cm-account-updated", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("cm-chat-seen", read);
      window.removeEventListener("storage", read);
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  }, [currentUserId, generation, joinRooms, load]);
  useEffect(() => {
    if (!livePreviews || generation !== authGeneration()) return;
    matchPreviewCache.write(currentUserId, generation, livePreviews);
  }, [currentUserId, generation, livePreviews]);
  const unread = useMemo(() => {
    const result: Record<string, boolean> = {};
    for (const match of matches) {
      const preview = previews[match.id];
      if (!preview || preview.senderUserId === currentUserId) continue;
      result[match.id] =
        !lastReadAt[match.id] ||
        Date.parse(preview.createdAt) > Date.parse(lastReadAt[match.id]);
    }
    return result;
  }, [matches, previews, lastReadAt, currentUserId]);
  return {
    account,
    matches,
    loading,
    ready,
    error,
    previewError,
    justMatched,
    dismissNewMatchBanner: () => setJustMatched(false),
    waitlisted: account.waitlisted,
    admissionStatus: account.admissionStatus,
    previews,
    typing,
    unread,
    reload,
    refresh: reload,
  };
}
