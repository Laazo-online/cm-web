// Browser-local, per-user/match unread timestamps. No read-receipt events.
const memory = new Map<string, Record<string, string>>();
function storageKey(userId: string) {
  return `cm:lastRead:${userId}`;
}
function valid(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
export function getReadState(userId: string): Record<string, string> {
  if (typeof window === "undefined") return {};
  const state = { ...memory.get(userId) };
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(storageKey(userId)) ?? "{}",
    );
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      for (const [key, value] of Object.entries(parsed)) {
        if (
          valid(value) &&
          (!state[key] || Date.parse(value) > Date.parse(state[key]))
        )
          Object.defineProperty(state, key, {
            value,
            writable: true,
            enumerable: true,
            configurable: true,
          });
      }
  } catch {
    /* Storage can be disabled; this tab retains its observed timestamps. */
  }
  memory.set(userId, state);
  return { ...state };
}
function write(userId: string, state: Record<string, string>) {
  memory.set(userId, state);
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {}
  window.dispatchEvent(new CustomEvent("cm-chat-seen", { detail: { userId } }));
}
export function markRead(userId: string, matchId: string, at: string) {
  if (typeof window === "undefined" || !valid(at)) return;
  const state = getReadState(userId);
  if (state[matchId] && Date.parse(state[matchId]) >= Date.parse(at)) return;
  write(userId, { ...state, [matchId]: at });
}
export function clearMatchRead(userId: string, matchId: string) {
  if (typeof window === "undefined") return;
  const state = getReadState(userId);
  if (!(matchId in state)) return;
  delete state[matchId];
  write(userId, state);
}
