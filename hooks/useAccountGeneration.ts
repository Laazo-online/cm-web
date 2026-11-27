"use client";
import { useEffect, useState } from "react";
import { authGeneration } from "@/lib/authLifecycle";
import { reconnectChatSocket } from "@/lib/socket";

// Only a revalidated same-account failure may resume a retained private view.
export function useAccountGeneration(subject: string) {
  const [generation, setGeneration] = useState(authGeneration);
  useEffect(() => {
    const restored = (event: Event) => {
      const detail = (
        event as CustomEvent<{ subject: string; generation: number }>
      ).detail;
      if (
        detail?.subject === subject &&
        detail.generation === authGeneration()
      ) {
        setGeneration(detail.generation);
        if (detail.generation !== generation) reconnectChatSocket();
      }
    };
    window.addEventListener("cm-account-session-restored", restored);
    return () =>
      window.removeEventListener("cm-account-session-restored", restored);
  }, [subject, generation]);
  return generation;
}
