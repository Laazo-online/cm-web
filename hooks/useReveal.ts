"use client";

import { useCallback, useEffect, useState } from "react";
import { getChatSocket } from "@/lib/socket";
import { getRevealedPhotos } from "@/lib/chatApi";
import type { RevealedPhoto, RevealStatus } from "@/lib/chatApi";

// Web port of cm-app's hooks/useReveal.ts — reuses the chat thread's
// already-open socket rather than managing its own connection.
export function useReveal(matchId: string, initialStatus: RevealStatus) {
  const [status, setStatus] = useState<RevealStatus>(initialStatus);
  const [photos, setPhotos] = useState<RevealedPhoto[] | null>(null);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = getChatSocket();
    const handleRequested = (payload: { matchId: string }) => {
      if (payload.matchId !== matchId) return;
      setStatus((prev) => ({ ...prev, otherReady: true }));
    };
    const handleRevealed = (payload: { matchId: string }) => {
      if (payload.matchId !== matchId) return;
      setStatus({ selfReady: true, otherReady: true, revealed: true });
    };
    socket.on("photo:requested", handleRequested);
    socket.on("photo:revealed", handleRevealed);
    return () => {
      socket.off("photo:requested", handleRequested);
      socket.off("photo:revealed", handleRevealed);
    };
  }, [matchId]);

  useEffect(() => {
    if (!status.revealed || photos) return;
    const load = () => {
      setLoadingPhotos(true);
      getRevealedPhotos(matchId)
        .then((data) => setPhotos(data.photos))
        .catch(() => setError("Couldn't load photos."))
        .finally(() => setLoadingPhotos(false));
    };
    load();
  }, [status.revealed, matchId, photos]);

  const requestReveal = useCallback(() => {
    setStatus((prev) => ({ ...prev, selfReady: true }));
    getChatSocket().emit("photo:request", { matchId });
  }, [matchId]);

  return { status, photos, loadingPhotos, error, requestReveal };
}
