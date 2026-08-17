import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";

interface AgeBlockResult {
  blocked: boolean;
}

export async function POST(request: Request) {
  const supabaseToken =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  const dateOfBirth =
    typeof body?.dateOfBirth === "string" ? body.dateOfBirth : null;

  if (!supabaseToken) {
    return NextResponse.json(
      {
        success: false,
        error: "Your verification session expired. Please start again.",
      },
      { status: 401 },
    );
  }
  if (!email || !dateOfBirth) {
    return NextResponse.json(
      { success: false, error: "Email and date of birth are required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(() =>
    cmServerRequest<AgeBlockResult>(
      "/auth/age-block",
      { email, dateOfBirth },
      { supabaseToken },
    ),
  );
}
