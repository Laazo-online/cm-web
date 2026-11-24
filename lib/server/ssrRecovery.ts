import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { CmServerError } from "./cmServer";
export async function handleSsrFailure(error: unknown): Promise<never> {
  if (error instanceof CmServerError && error.status === 401) {
    const h = await headers();
    if (!h.has("x-cm-retry")) redirect(`/api/auth/recover?return=${encodeURIComponent(h.get("x-cm-return") || "/matches")}`);
  }
  throw error;
}
