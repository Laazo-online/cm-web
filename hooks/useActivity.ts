"use client";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { activityStore, notificationFromEvent, type ActivityRow } from "@/lib/activity";
import { authGeneration } from "@/lib/authLifecycle";
import { cmGet } from "@/lib/cmClient";
import { getChatSocket } from "@/lib/socket";
import { isFriendId } from "@/lib/friendsContracts";
import { useAccountGeneration } from "./useAccountGeneration";
const events = [
  "match:found",
  "message:new",
  "friend_request:received",
  "friend_match:updated",
  "friend_message:new",
  "event:match_found",
  "event:no_match",
];
const emptyRows: ActivityRow[] = [];
export function useActivity(subject: string, available = true) {
  const generation = useAccountGeneration(subject),
    pathname = usePathname(),
    store = useMemo(
      () => activityStore(subject, generation),
      [subject, generation],
    );
  const rows = useSyncExternalStore(
      store.subscribe,
      store.snapshot,
      () => emptyRows,
    ),
    [access, setAccess] = useState({
      verified: false,
      error: null as string | null,
    }),
    check = useRef(() => {}),
    [restricted, setRestricted] = useState(false);
  useEffect(() => {
    let active = true,
      allowed = false,
      revision = 0;
    const current = () => active && generation === authGeneration();
    const deny = () => {
      if (!current()) return;
      revision++;
      allowed = false;
      setRestricted(true);
      store.clear();
      setAccess({
        verified: false,
        error: "Updates are unavailable until your account is verified.",
      });
    };
    const verify = async () => {
      if (!current() || !available || document.visibilityState === "hidden")
        return;
      const version = ++revision;
      allowed = false;
      try {
        const me = await cmGet<{ id: string; status: string }>("users/me");
        if (!current() || version !== revision) return;
        if (
          !me ||
          me.id !== subject ||
          !["active", "paused"].includes(me.status)
        ) {
          deny();
          return;
        }
        store.prune();
        store.removePath(pathname);
        allowed = true;
        setRestricted(false);
        setAccess({ verified: true, error: null });
      } catch {
        if (current() && version === revision) {
          store.clear();
          setAccess({
            verified: false,
            error: "Could not verify updates. Refresh to try again.",
          });
        }
      }
    };
    check.current = () => {
      void verify();
    };
    const visible = () => {
      if (document.visibilityState === "hidden") {
        allowed = false;
        revision++;
        setAccess({ verified: false, error: null });
      } else void verify();
    };
    const pageHidden = () => {
      allowed = false;
      revision++;
      store.clear();
      setAccess({ verified: false, error: null });
    };
    const socket = getChatSocket(),
      handlers = events.map((event) => {
        const fn = (raw: unknown) => {
          if (!current() || !allowed || document.visibilityState === "hidden")
            return;
          if (
            event === "friend_match:updated" &&
            raw &&
            typeof raw === "object"
          ) {
            const p = raw as { friendMatchId?: unknown; status?: unknown };
            if (
              isFriendId(p.friendMatchId) &&
              ["ended", "blocked", "expired", "rejected"].includes(
                String(p.status),
              )
            ) {
              store.removePath("/friends/" + p.friendMatchId);
              store.remove("friend_request:" + p.friendMatchId);
              return;
            }
          }
          const hint = notificationFromEvent(event, raw, subject, pathname);
          if (hint) store.add(hint);
        };
        socket.on(event, fn);
        return { event, fn };
      });
    const ended = (raw: unknown) => {
      if (
        current() &&
        raw &&
        typeof raw === "object" &&
        isFriendId((raw as { matchId?: unknown }).matchId)
      )
        store.removePath("/matches/" + (raw as { matchId: string }).matchId);
    };
    const disconnected = () => {
      if (!current()) return;
      allowed = false;
      revision++;
      setAccess((previous) => ({ ...previous, verified: false }));
    };
    socket.on("disconnect", disconnected);
    socket.on("match:ended", ended);
    socket.on("connect", verify);
    window.addEventListener("focus", visible);
    window.addEventListener("online", visible);
    window.addEventListener("pageshow", visible);
    window.addEventListener("pagehide", pageHidden);
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("cm-account-updated", verify);
    window.addEventListener("cm-session-invalid", deny);
    if (available) void verify();
    else deny();
    return () => {
      active = false;
      revision++;
      check.current = () => {};
      for (const { event, fn } of handlers) socket.off(event, fn);
      socket.off("connect", verify);
      socket.off("disconnect", disconnected);
      socket.off("match:ended", ended);
      window.removeEventListener("focus", visible);
      window.removeEventListener("online", visible);
      window.removeEventListener("pageshow", visible);
      window.removeEventListener("pagehide", pageHidden);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("cm-account-updated", verify);
      window.removeEventListener("cm-session-invalid", deny);
    };
  }, [available, generation, pathname, store, subject]);
  useEffect(() => {
    if (!rows.length) return;
    const timer = setTimeout(
      () => store.prune(),
      Math.max(
        25,
        Math.min(...rows.map((r) => r.at + 3600000 - Date.now())) + 25,
      ),
    );
    return () => clearTimeout(timer);
  }, [rows, store]);
  return {
    restricted,
    rows: access.verified ? rows : [],
    ...access,
    dismiss: (key: string) => store.remove(key),
    clear: () => store.clear(),
    refresh: () => check.current(),
  };
}
