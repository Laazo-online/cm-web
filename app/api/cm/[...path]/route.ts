import { NextRequest, NextResponse } from "next/server";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { getValidAccessToken } from "@/lib/server/session";

// Generic authenticated GET proxy for any cm-server endpoint this app's
// client code needs to call directly (matches, messages, pitch, reveal
// status/photos, users/me) — same shape as
// app/api/onboarding/[...path]/route.ts, but GET-only: every HTTP
// endpoint this feature needs is a GET per cm-server's docs/API.md (chat
// send, reveal, unmatch/block/report are all Socket.IO commands, not
// HTTP).
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  const { path } = await context.params;
  const search = request.nextUrl.search;

  try {
    const data = await cmServerAuthedRequest(`/${path.join("/")}${search}`, {
      method: "GET",
      accessToken,
    });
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
