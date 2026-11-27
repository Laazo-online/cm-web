import { createHash } from "node:crypto";
import { CmServerError, cmServerRequest } from "./cmServer";
export const AT = "cm_at", RT = "cm_rt";
const LIFETIME = 30_000, LIMIT = 1024;
type Entry = { generation: number; until: number; active: number; invalidated: boolean };
type Tokens = { accessToken: string; refreshToken: string };
export type Result = { kind: "ok"; token: string; update?: Tokens } | { kind: "invalid" | "unavailable" | "stale" };
type Registry = { generations: Map<string, Entry>; flights: Map<string, Promise<Result>>; saturatedUntil: number };
const registryKey = Symbol.for("cm-web.session-coordinator.v1");
const globals = globalThis as typeof globalThis & { [registryKey]?: Registry };
const registry = globals[registryKey] ??= { generations: new Map(), flights: new Map(), saturatedUntil: 0 };
const { generations, flights } = registry;
type Current = (() => boolean) & { flightKey?: string };
export function expiry(token: string): number {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || parts.some(part => !part || !/^[A-Za-z0-9_-]+$/.test(part))) return 0;
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString());
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    const n = payload.exp;
    return header && typeof header === "object" && !Array.isArray(header) && payload && typeof payload === "object" && !Array.isArray(payload) && typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : 0;
  } catch { return 0; }
}
function key(token: string) { return createHash("sha256").update(token).digest("hex"); }
function clean() { const now = Date.now(); for (const [k, v] of generations) if (v.until <= now || (!v.active && !v.invalidated)) generations.delete(k); }
export function invalidate(token?: string | null) {
  if (!token) return;
  clean(); const k = key(token), old = generations.get(k);
  if (!old && generations.size >= LIMIT) { registry.saturatedUntil = Date.now() + LIFETIME; return; }
  if (old) { old.generation++; old.invalidated = true; old.until = Math.max(old.until, Date.now() + LIFETIME); }
  else generations.set(k, { generation: 1, active: 0, invalidated: true, until: Date.now() + LIFETIME });
}
export function track(refresh?: string | null, lifetime = LIFETIME): { current: Current; release: () => void } {
  const started = Date.now(); clean();
  if (!refresh) return { current: () => Date.now() - started < lifetime, release: () => {} };
  const k = key(refresh); let e = generations.get(k);
  if (e?.invalidated || (!e && (Date.now() < registry.saturatedUntil || generations.size >= LIMIT))) return { current: () => false, release: () => {} };
  if (!e) { e = { generation: 0, until: started + lifetime, active: 0, invalidated: false }; generations.set(k, e); }
  e.active++; e.until = Math.max(e.until, started + lifetime); const entry = e, generation = e.generation;
  const current: Current = () => Date.now() - started < lifetime && generations.get(k) === entry && entry.generation === generation && !entry.invalidated;
  current.flightKey = `${k}:${generation}`;
  let released = false;
  return { current, release: () => { if (released) return; released = true; if (generations.get(k) === entry) { entry.active = Math.max(0, entry.active - 1); if (!entry.active && !entry.invalidated) generations.delete(k); } } };
}
export async function resolve(access: string | undefined, refresh: string | undefined, current: Current, force = false): Promise<Result> {
  if (!current()) return { kind: "stale" };
  if (!force && access && expiry(access) > Date.now() / 1000 + 5) return { kind: "ok", token: access };
  if (!refresh) return { kind: "invalid" };
  const k = current.flightKey ?? key(refresh);
  let flight = flights.get(k);
  if (!flight) {
    if (flights.size >= LIMIT) return { kind: "unavailable" };
    flight = (async (): Promise<Result> => {
      try {
        const t = await cmServerRequest<Tokens>("/auth/refresh", { refreshToken: refresh });
        if (!t || typeof t.accessToken !== "string" || expiry(t.accessToken) <= Date.now() / 1000 || t.refreshToken !== refresh) return { kind: "unavailable" };
        return { kind: "ok", token: t.accessToken, update: t };
      } catch (e) { return { kind: e instanceof CmServerError && e.status === 401 ? "invalid" : "unavailable" }; }
    })();
    flights.set(k, flight); void flight.finally(() => { if (flights.get(k) === flight) flights.delete(k); });
  }
  const result = await flight;
  return current() ? result : { kind: "stale" };
}
export function cookieOptions(maxAge: number) { return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/", maxAge }; }
export function age(token: string) { return Math.max(0, Math.min(1800, Math.floor(expiry(token) - Date.now()/1000))); }
