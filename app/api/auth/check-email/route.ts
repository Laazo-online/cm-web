import { NextResponse } from "next/server";
import { cmServerRequest, handleCmServerRoute } from "@/lib/server/cmServer";

interface CheckEmailResult {
  exists: boolean;
  blocked: boolean;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email : null;
  if (!email) {
    return NextResponse.json(
      { success: false, error: "Email is required." },
      { status: 400 },
    );
  }

  return handleCmServerRoute(() =>
    cmServerRequest<CheckEmailResult>("/auth/check-email", { email }),
  );
}
