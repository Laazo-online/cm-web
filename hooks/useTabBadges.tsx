"use client";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getChatSocket } from "@/lib/socket";
import { useAuth } from "@/hooks/useAuth";

const empty = { friends: 0, dating: 0 };
const BadgeContext = createContext(empty);
export const useTabBadges = () => useContext(BadgeContext);

function currentView(path: string) {
  if (path === "/friends") return { scope: "friends" };
  if (path === "/matches") return { scope: "dating" };
  const match = /^\/(friends|matches)\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.exec(path);
  return match ? { scope: match[1] === "friends" ? "friends" : "dating", thread: match[2] } : {};
}

export function TabBadgeProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { isAuthenticated } = useAuth();
  const [counts, setCounts] = useState(empty);
  useEffect(() => {
    if (!isAuthenticated) {
      setCounts(empty);
      return;
    }
    const socket = getChatSocket();
    let sequence = 0;
    function refresh() {
      if (!socket.connected || !(document.visibilityState === "visible")) return;
      const request = ++sequence;
      socket.timeout(5000).emit("chat:tab-badges", currentView(path), (error: unknown, result: typeof empty | null) => {
        if (!error && request === sequence && result) setCounts(result);
      });
    }
    const events = ["connect", "chat:tab-badges-changed", "match:ended", "friend_match:updated"];
    for (const event of events) socket.on(event, refresh);
    document.addEventListener("visibilitychange", refresh);
    refresh();
    return () => {
      sequence++;
      for (const event of events) socket.off(event, refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [isAuthenticated, path]);
  return <BadgeContext.Provider value={counts}>{children}</BadgeContext.Provider>;
}
