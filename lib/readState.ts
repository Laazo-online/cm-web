// Browser-local, per-user/match unread timestamps. No read-receipt events.
const memory = new Map<string, Record<string, string>>();
export type ReadScope = "dating" | "friends";
function storageKey(userId: string, scope: ReadScope) {
  return scope === "friends"
    ? `cm:friends:lastRead:${userId}`
    : `cm:lastRead:${userId}`;
}
function valid(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
export function getReadState(
  userId: string,
  scope: ReadScope = "dating",
): Record<string, string> {
  if (typeof window === "undefined") return {};
  const key = storageKey(userId, scope),
    state = { ...memory.get(key) };
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(key) ?? "{}",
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
  memory.set(key, state);
  return { ...state };
}
function write(
  userId: string,
  state: Record<string, string>,
  scope: ReadScope,
) {
  memory.set(storageKey(userId, scope), state);
  try {
    window.localStorage.setItem(
      storageKey(userId, scope),
      JSON.stringify(state),
    );
  } catch {}
  window.dispatchEvent(
    new CustomEvent("cm-chat-seen", { detail: { userId, scope } }),
  );
}
export function markRead(
  userId: string,
  matchId: string,
  at: string,
  scope: ReadScope = "dating",
) {
  if (typeof window === "undefined" || !valid(at)) return;
  const state = getReadState(userId, scope);
  if (state[matchId] && Date.parse(state[matchId]) >= Date.parse(at)) return;
  write(userId, { ...state, [matchId]: at }, scope);
}
export function clearMatchRead(
  userId: string,
  matchId: string,
  scope: ReadScope = "dating",
) {
  if (typeof window === "undefined") return;
  const state = getReadState(userId, scope);
  if (!(matchId in state)) return;
  delete state[matchId];
  write(userId, state, scope);
}
