import { isValidDobString } from "@/lib/dob";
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
  const email = typeof body?.email === "string" ? body.email : null;
  const password = typeof body?.password === "string" ? body.password : null;
  const dateOfBirth = typeof body?.dateOfBirth === "string" ? body.dateOfBirth : "";

  if (!supabaseToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Your verification session expired. Please start again.",
      },
      { status: 401 },
    );
  }
  if (!email || !password) {
    return NextResponse.json(
      { success: false, error: "Email and password are required." },
      { status: 400 },
    );
  }

  if (!isValidDobString(dateOfBirth)) {
    return NextResponse.json(
      { success: false, error: "A valid date of birth is required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(async () => {
    const tokens = await cmServerRequest<AuthTokens>(
      "/auth/signup/complete",
      { email, password, dateOfBirth },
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
