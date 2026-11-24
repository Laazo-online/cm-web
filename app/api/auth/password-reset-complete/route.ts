import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";
import { setSessionCookies } from "@/lib/server/session";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

async function handlePost(request: Request) {
  const supabaseToken =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const body = await request.json().catch(() => null);
  const password = typeof body?.password === "string" ? body.password : null;

  if (!supabaseToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Your verification session expired. Please start again.",
      },
      { status: 401 },
    );
  }
  if (!password) {
    return NextResponse.json(
      { success: false, error: "Password is required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(async () => {
    const tokens = await cmServerRequest<AuthTokens>(
      "/auth/password-reset/complete",
      { password },
      { supabaseToken },
    );
    await setSessionCookies(tokens);
    return { loggedIn: true };
  });
}

export async function POST(request: Request) {
  const response = await handlePost(request);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
