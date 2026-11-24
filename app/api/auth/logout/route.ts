import { NextResponse } from "next/server";
import { cmServerRequest } from "@/lib/server/cmServer";
import { invalidate } from "@/lib/server/sessionCoordinator";
import { clearSessionCookies, getRefreshToken } from "@/lib/server/session";

async function handlePost() {
  const refreshToken = await getRefreshToken();
  invalidate(refreshToken);
  if (refreshToken) {
    try {
      await cmServerRequest("/auth/logout", { refreshToken });
    } catch {
      // Best-effort server-side revocation, mirrors cm-app's logout() — the
      // cookies are cleared below regardless of whether this call succeeds.
    }
  }
  await clearSessionCookies();
  return NextResponse.json({ success: true, data: { loggedOut: true } });
}

export async function POST() {
  const response = await handlePost();
  response.headers.set("Cache-Control", "no-store");
  return response;
}
