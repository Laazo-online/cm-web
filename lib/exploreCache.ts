import { validExploreSnapshot, type ExploreSnapshot } from "./exploreContracts";
const prefix = "cm:explore:v1:";
const memory = new Map<string, ExploreSnapshot>();
export function clearExploreCache(subject?: string) {
  if (subject) memory.delete(subject);
  else memory.clear();
  try {
    if (typeof window === "undefined") return;
    const storage = window.sessionStorage;
    if (subject) storage.removeItem(prefix + subject);
    else
      for (let n = storage.length - 1; n >= 0; n--) {
        const k = storage.key(n);
        if (k?.startsWith(prefix)) storage.removeItem(k);
      }
  } catch {}
}
export function readExploreCache(
  subject: string,
  now = Date.now(),
): ExploreSnapshot | undefined {
  let value: unknown = memory.get(subject);
  try {
    if (typeof window !== "undefined") {
      const raw = window.sessionStorage.getItem(prefix + subject);
      if (raw !== null) {
        try {
          value = JSON.parse(raw);
        } catch {
          value = undefined;
        }
      }
    }
  } catch {}
  if (!validExploreSnapshot(value, subject, now)) {
    clearExploreCache(subject);
    return;
  }
  // Returning a value cannot expose another account's bounded tab snapshot.
  return structuredClone(value);
}
export function saveExploreCache(subject: string, value: ExploreSnapshot) {
  if (!validExploreSnapshot(value, subject)) return;
  memory.clear();
  memory.set(subject, structuredClone(value));
  try {
    if (typeof window !== "undefined") {
      const storage = window.sessionStorage;
      for (let n = storage.length - 1; n >= 0; n--) {
        const k = storage.key(n);
        if (k?.startsWith(prefix) && k !== prefix + subject)
          storage.removeItem(k);
      }
      storage.setItem(prefix + subject, JSON.stringify(value));
    }
  } catch {}
}
