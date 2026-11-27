"use client";
import { createContext, useContext, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { submitTraitAnswer, type TraitQuestion } from "@/lib/onboarding";
import { TraitQueue } from "@/lib/traitQueue";

class Journey {
  active = false;
  subject: string | null = null;
  catalog: TraitQuestion[] | null = null;
  friendsRetryRequested = false;
  friendsRetryAfter = 0;
  friendsError: string | null = null;
  friendsSelected: string[] = [];
  friendsAnswers: Record<string, string> = {};
  queue = new TraitQueue(item => this.active && this.subject ? submitTraitAnswer(this.subject, item.questionId, item.choice) : Promise.resolve({ error: "Session unavailable.", status: 409 }));
  requestFriendsRetry() { this.friendsRetryRequested = true; }
  consumeFriendsRetry() { const value = this.friendsRetryRequested; this.friendsRetryRequested = false; return value; }
  setFriendsSelected(value: string[]) { this.friendsSelected = value; }
  setFriendsAnswers(value: Record<string, string>) { this.friendsAnswers = value; }
  setFriendsPending(error: string | null) { this.friendsRetryAfter = Date.now() + 60000; this.friendsError = error; }
  clearFriendsError() { this.friendsError = null; }
  setActive(active: boolean) { this.active = active; }
  setCatalog(catalog: TraitQuestion[]) { this.catalog = catalog; }
  pin(subject: string) { if (this.subject && this.subject !== subject) return false; this.subject = subject; return true; }
}
const Context = createContext<Journey | null>(null);
export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [journey] = useState(() => new Journey());
  const cleanup = useRef<ReturnType<typeof setTimeout> | null>(null);
  useLayoutEffect(() => {
    journey.setActive(true);
    if (cleanup.current) clearTimeout(cleanup.current);
    return () => { journey.setActive(false); cleanup.current = setTimeout(() => journey.queue.dispose(), 0); };
  }, [journey]);
  return <Context.Provider value={journey}>{children}</Context.Provider>;
}
export function useOnboardingJourney() {
  const journey = useContext(Context);
  if (!journey) throw new Error("Missing onboarding provider");
  return journey;
}
