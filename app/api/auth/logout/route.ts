import { NextResponse } from "next/server";
import { cmServerRequest } from "@/lib/server/cmServer";
import { clearSessionCookies, getRefreshToken } from "@/lib/server/session";

export async function POST() {
  const refreshToken = await getRefreshToken();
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
