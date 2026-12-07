import { clearActivityData } from "./activity";
import { clearYouCache } from "./youCache";
import { clearPageCaches } from "./pageCache";
let generation = 0;
let owner: number | null = null;
const active = new Map<AbortController, Promise<void>>();
export function isProtectedPath(pathname: string) { return pathname === "/welcome" || /^\/(matches|onboarding|friends|explore|weekly-event|activity|notifications)(?:\/|$)/.test(pathname); }
export function authGeneration() { return generation; }
export async function beginAuthTransition(): Promise<number | null> {
  if (owner !== null) return null;
  const ticket = ++generation; owner = ticket; clearActivityData(); clearYouCache(); clearPageCaches();
  const pending = [...active.values()]; for (const controller of active.keys()) controller.abort();
  await Promise.allSettled(pending); return owner === ticket ? ticket : null;
}
export function endAuthTransition(ticket: number) { if (owner === ticket) owner = null; }
export async function sessionJson(input: RequestInfo | URL, init: RequestInit = {}) {
  if (owner !== null) throw new Error("Session changing.");
  const captured = generation, controller = new AbortController(); let done!: () => void;
  const finished = new Promise<void>(resolve => { done = resolve; }); active.set(controller, finished);
  try {
    const response = await fetch(input, { ...init, cache: "no-store", signal: controller.signal });
    const json = await response.json().catch(() => null);
    if (captured !== generation) throw new Error("Session changed.");
    if (response.status === 401 && !String(input).startsWith("/api/auth/session") && json?.code === "SESSION_INVALID") window.dispatchEvent(new Event("cm-session-invalid"));
    return { response, json };
  } finally { active.delete(controller); done(); }
}
