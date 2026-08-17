// Client-side counterpart to lib/server/cmServer.ts's envelope handling —
// every browser-triggered call to cm-server goes through /api/cm/*
// (Task 5's proxy), never a direct browser->cm-server fetch.
export async function cmGet<T>(path: string): Promise<T> {
  const response = await fetch(`/api/cm/${path}`);
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success) {
    throw new Error(
      typeof json?.error === "string" ? json.error : "Something went wrong.",
    );
  }
  return json.data as T;
}
