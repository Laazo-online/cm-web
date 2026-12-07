import { sessionJson } from "./authLifecycle";
// Client-side counterpart to lib/server/cmServer.ts's envelope handling —
// every browser-triggered call to cm-server goes through /api/cm/*
// (Task 5's proxy), never a direct browser->cm-server fetch.
export async function cmGet<T>(path: string): Promise<T> {
  const { response, json } = await sessionJson(`/api/cm/${path}`);
  if (!response.ok || !json?.success) {
    throw Object.assign(
      new Error(typeof json?.error === "string" ? json.error : "Something went wrong."),
      { status: response.status },
    );
  }
  return json.data as T;
}
