"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { getChatSocket } from "@/lib/socket";
import {
  getRevealStatus,
  getRevealedPhotos,
  type RevealStatus,
} from "@/lib/chatApi";
import { getMatches } from "@/lib/matchesApi";
import { ThreadActions } from "@/lib/threadActions";
import { useAccountGeneration } from "./useAccountGeneration";

export function useThreadActions(
  matchId: string,
  subject: string,
  initial: RevealStatus | null,
  canSend: boolean,
  chatEnded: boolean,
  markEnded: () => void,
) {
  const generation = useAccountGeneration(subject);
  const [owner] = useState(
    () =>
      new ThreadActions(matchId, initial, {
        readStatus: () => getRevealStatus(matchId),
        readPhotos: () => getRevealedPhotos(matchId),
        isActive: async (current) =>
          (await getMatches(current)).matches.some(
            (match) => match.id === matchId,
          ),
        onEnded: () => {
          markEnded();
          window.dispatchEvent(new Event("cm-account-updated"));
        },
      }),
  );
  const state = useSyncExternalStore(
    owner.subscribe,
    owner.snapshot,
    owner.snapshot,
  );
  useEffect(() => {
    let active = true;
    const current = () => active && generation === authGeneration();
    const stop = owner.start(getChatSocket(), current);
    const refresh = () => {
      if (current() && document.visibilityState === "visible") {
        void owner.refreshStatus();
        void owner.checkMatch(false);
      }
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stop();
      active = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [owner, generation]);
  useEffect(() => owner.setCanSend(canSend), [owner, canSend]);
  useEffect(() => {
    if (chatEnded) owner.end();
  }, [owner, chatEnded]);
  return { ...state, owner };
}
