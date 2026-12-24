import type { ChatMessage } from "./chatRecovery";

// The server sends a grace period without a deadline. Keep receipt times
// only in this session so a warning can follow the viewer between routes.
const warnings = new Map<string, number>();
const listeners = new Set<() => void>();

export function subscribeWarnings(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function warningFor(matchId: string) {
  return warnings.get(matchId);
}

export function recordWarning(payload: unknown) {
  if (!payload || typeof payload !== "object") return;
  const { matchId, gracePeriodMs } = payload as Record<string, unknown>;
  if (typeof matchId !== "string" || !matchId.trim() ||
      typeof gracePeriodMs !== "number" || !Number.isSafeInteger(gracePeriodMs) ||
      gracePeriodMs <= 0) return;
  warnings.set(matchId, Date.now());
  for (const listener of listeners) listener();
}

export function clearWarning(matchId: string) {
  if (warnings.delete(matchId)) for (const listener of listeners) listener();
}

export function clearWarnings() {
  warnings.clear();
  for (const listener of listeners) listener();
}

// A confirmed reply may have arrived while the thread was closed. A chat
// active within the 48 hours before receipt cannot still be due for a warning.
export function hasRecentReply(matchId: string, receivedAt: number, messages: readonly ChatMessage[]) {
  const cutoff = receivedAt - 48 * 60 * 60 * 1000;
  return messages.some(m => m.matchId === matchId && m.status === "sent" && Date.parse(m.createdAt) > cutoff);
}
