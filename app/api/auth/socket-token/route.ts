import { NextResponse } from "next/server";
import { getValidAccessToken } from "@/lib/server/session";

// The one deliberate exception to "access token never reaches the
// browser" — Socket.IO's handshake auth payload is evaluated by
// socket.io-client running in the tab, so there's no server-proxy step
// available the way there is for a normal HTTP fetch. See lib/socket.ts
// for the client that calls this, and the design doc's Data & auth layer
// section for the full reasoning.
export async function GET(): Promise<NextResponse> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }
  return NextResponse.json({ success: true, data: { accessToken } });
}
