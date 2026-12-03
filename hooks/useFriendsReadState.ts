"use client";
import { useEffect, useState } from "react";
import { getReadState } from "@/lib/readState";
import { authGeneration } from "@/lib/authLifecycle";
import { useAccountGeneration } from "./useAccountGeneration";
export function useFriendsReadState(subject: string) {
  const generation = useAccountGeneration(subject),
    [read, setRead] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const update = () => {
      if (active && generation === authGeneration())
        setRead(getReadState(subject, "friends"));
    };
    const storage = (event: StorageEvent) => {
      if (event.key === null || event.key === `cm:friends:lastRead:${subject}`)
        update();
    };
    const seen = (event: Event) => {
      const d = (event as CustomEvent<{ userId: string; scope?: string }>)
        .detail;
      if (d?.userId === subject && d.scope === "friends") update();
    };
    void Promise.resolve().then(update);
    window.addEventListener("storage", storage);
    window.addEventListener("cm-chat-seen", seen);
    return () => {
      active = false;
      window.removeEventListener("storage", storage);
      window.removeEventListener("cm-chat-seen", seen);
    };
  }, [subject, generation]);
  return read;
}
