import { NextRequest, NextResponse } from "next/server";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { getValidAccessToken } from "@/lib/server/session";

// Generic authenticated proxy for every cm-server /onboarding/* endpoint —
// one route instead of one file per endpoint (the shape app/api/auth/*
// uses), because onboarding has more endpoints, includes real GETs, and
// every call needs the same "attach the access token, silently refresh it
// first if needed" behavior that getValidAccessToken() already centralizes.
async function handle(
  request: NextRequest,
  path: string[],
  method: "GET" | "POST",
): Promise<NextResponse> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    return NextResponse.json(
      { success: false, error: "Not authenticated." },
      { status: 401 },
    );
  }

  const body =
    method === "POST" ? await request.json().catch(() => ({})) : undefined;

  try {
    const data = await cmServerAuthedRequest(`/onboarding/${path.join("/")}`, {
      method,
      accessToken,
      body,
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

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  return handle(request, path, "GET");
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  return handle(request, path, "POST");
}
