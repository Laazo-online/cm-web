import { NextRequest, NextResponse } from "next/server";
import { CmServerError, cmServerAuthedRequest } from "@/lib/server/cmServer";
import { getValidAccessToken } from "@/lib/server/session";

function subject(token: string): string | null {
  try {
    const value = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    return typeof value.sub === "string" && value.sub ? value.sub : null;
  } catch { return null; }
}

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

  const marker = subject(accessToken);
  const scoped = ["questions/trait", "answers/trait", "photos/upload-urls", "photos/complete"].includes(path.join("/"));
  if (scoped && (!marker || request.headers.get("x-onboarding-subject") !== marker)) {
    return NextResponse.json({ success: false, error: "Your session changed. Please restart onboarding." }, { status: 409 });
  }

  const body =
    method === "POST" ? await request.json().catch(() => ({})) : undefined;

  try {
    const data = await cmServerAuthedRequest(`/onboarding/${path.join("/")}`, {
      method,
      accessToken,
      body,
    });
    const response = NextResponse.json({ success: true, data });
    if (path.join("/") === "status" && marker) response.headers.set("x-onboarding-subject", marker);
    response.headers.set("Cache-Control", "no-store");
    return response;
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
