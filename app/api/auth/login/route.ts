import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";
import { setSessionCookies } from "@/lib/server/session";

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

async function handlePost(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  const password = typeof body?.password === "string" ? body.password : null;
  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: "Email and password are required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(async () => {
    const tokens = await cmServerRequest<AuthTokens>("/auth/login", {
      email,
      password,
    });
    await setSessionCookies(tokens);
    return { loggedIn: true };
  });
}

export async function POST(request: Request) {
  const response = await handlePost(request);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
