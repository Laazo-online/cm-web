import { clearWarning, clearWarnings } from "./datingWarnings";
import type { ChatHistoryPage } from "./chatRecovery";
import type { PitchCardData, RevealedPhoto } from "./chatApi";
import type { FriendPitch } from "./friendChatApi";
import type { FriendsList } from "./friendsContracts";
import type { MatchPreview } from "./matchesApi";
import type { WeeklyStatus } from "./weeklyEventContracts";

const MAX_AGE = 30_000;

export class PageCache<T> {
  private entries = new Map<string, { value: T; expiresAt: number }>();
  private subject?: string;
  private generation?: number;

  constructor(private limit = 1, private now = Date.now, private maxAge = MAX_AGE) {}

  read(subject: string, generation: number, key = "") {
    if (subject !== this.subject || generation !== this.generation) return;
    const entry = this.entries.get(key);
    return entry && entry.expiresAt > this.now() ? entry.value : undefined;
  }

  write(subject: string, generation: number, value: T, key = "", deadline = Infinity) {
    if (subject !== this.subject || generation !== this.generation) {
      this.clear();
      this.subject = subject;
      this.generation = generation;
    }
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: Math.min(deadline, this.now() + this.maxAge) });
    if (this.entries.size > this.limit) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }

  delete(key = "") {
    this.entries.delete(key);
  }

  clear() {
    this.entries.clear();
    this.subject = undefined;
    this.generation = undefined;
  }
}

export const friendsListCache = new PageCache<FriendsList>();
export const matchPreviewCache = new PageCache<Record<string, MatchPreview>>();
export const weeklyStatusCache = new PageCache<WeeklyStatus>(1, Date.now, 5 * 60_000);
const threadCacheAge = 5 * 60_000;
export const datingHistoryCache = new PageCache<ChatHistoryPage>(12, Date.now, threadCacheAge);
export const datingPitchCache = new PageCache<PitchCardData | null>(12, Date.now, threadCacheAge);
export const revealedPhotosCache = new PageCache<{ photos: RevealedPhoto[]; expiresAt: number }>(12, Date.now, Infinity);
export function clearDatingThread(id: string) {
  clearWarning(id);
  revealedPhotosCache.delete(id);
  datingHistoryCache.delete(id);
  datingPitchCache.delete(id);
}
export const friendHistoryCache = new PageCache<ChatHistoryPage>(12, Date.now, threadCacheAge);
export const friendPitchCache = new PageCache<FriendPitch | null>(12, Date.now, threadCacheAge);

export function clearPageCaches() {
  clearWarnings();
  friendsListCache.clear();
  matchPreviewCache.clear();
  weeklyStatusCache.clear();
  revealedPhotosCache.clear();
  datingHistoryCache.clear();
  datingPitchCache.clear();
  friendHistoryCache.clear();
  friendPitchCache.clear();
}

export function clearFriendThread(id: string) {
  friendHistoryCache.delete(id);
  friendPitchCache.delete(id);
}

export function rememberWeeklyStatus(subject: string, generation: number, status: WeeklyStatus) {
  const week = status.week;
  const now = Date.now();
  const phases = week ? [week.opensAt, week.closesAt, week.revealAt].map(Date.parse) : [];
  if (week && ["not_started", "in_progress"].includes(status.state) && Date.parse(week.closesAt) <= now) {
    weeklyStatusCache.clear();
    return;
  }
  if (week && status.state === "awaiting_reveal" && Date.parse(week.revealAt) <= now) {
    weeklyStatusCache.clear();
    return;
  }
  weeklyStatusCache.write(subject, generation, status, "", Math.min(...phases.filter((time) => time > now)));
}
