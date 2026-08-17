import { NextResponse } from "next/server";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { clearSessionCookies, getValidAccessToken } from "@/lib/server/session";

// Web counterpart of cm-app's deleteUnverifiedAccount — reached only from
// onboarding/profile-basics' DOB-re-entry fallback (see that page), when a
// real, password-authenticated account's date of birth never reached the
// server (the sessionStorage handoff came up empty). A re-entered date
// can't be verified against anything, so it's never trusted; this
// permanently blocks the email and hard-deletes the account server-side
// (see cm-server's docs/API.md → POST /users/me/dob-mismatch-block).
//
// The account is gone server-side after this succeeds, so there's no
// session left to revoke via /auth/logout — this clears the cookies
// directly instead, same as cm-app's clearLocalSession does on-device.
export async function POST() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  try {
    const data = await cmServerAuthedRequest<{ blocked: boolean }>(
      "/users/me/dob-mismatch-block",
      {
        method: "POST",
        accessToken,
      },
    );
    await clearSessionCookies();
    return NextResponse.json({ success: true, data });
  } catch (err) {
    if (err instanceof CmServerError) {
      return NextResponse.json(
        { success: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { success: false, error: "Something went wrong." },
      { status: 500 },
    );
  }
}
