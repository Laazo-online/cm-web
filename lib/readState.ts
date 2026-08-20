// Per-user, per-match "last seen" timestamps, used only to derive the
// matches list's unread dot. Namespaced by userId so two accounts signing
// in on the same browser don't bleed unread state into each other.
function storageKey(userId: string): string {
  return `cm:lastRead:${userId}`;
}

export function getReadState(userId: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  const raw = window.localStorage.getItem(storageKey(userId));
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, string>;
  } catch {
    return {};
  }
}

export function markRead(userId: string, matchId: string, at: string): void {
  if (typeof window === "undefined") return;
  const state = getReadState(userId);
  state[matchId] = at;
  window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
}

export function clearMatchRead(userId: string, matchId: string): void {
  if (typeof window === "undefined") return;
  const state = getReadState(userId);
  if (!(matchId in state)) return;
  delete state[matchId];
  window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
}
