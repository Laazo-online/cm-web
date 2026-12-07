import { createHash } from "node:crypto";
import type { OnboardingStatus } from "../onboarding";
import { expiry } from "./sessionCoordinator";

type Entry = { until: number; status: OnboardingStatus };
const key = Symbol.for("cm-web.completed-mode-sessions.v1");
const registry = globalThis as typeof globalThis & { [key]?: Map<string, Entry> };
const completed = registry[key] ??= new Map<string, Entry>();
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export function forgetModeCompletion(token?: string) {
  if (token) completed.delete(digest(token));
}

export function rememberModeCompletion(token: string, status: OnboardingStatus) {
  const until = expiry(token) * 1000;
  if (until <= Date.now() || (status.onboardingStatus !== "completed" && !status.friends.completed)) {
    forgetModeCompletion(token);
    return;
  }
  if (completed.size >= 2048) completed.delete(completed.keys().next().value!);
  completed.set(digest(token), { until, status });
}

export function readModeCompletion(token: string, mode: "dating" | "friends") {
  const id = digest(token);
  const entry = completed.get(id);
  if (!entry) return;
  if (entry.until > Date.now()) {
    const ready = mode === "friends" ? entry.status.friends.completed : entry.status.onboardingStatus === "completed";
    return ready ? entry.status : undefined;
  }
  completed.delete(id);

}
