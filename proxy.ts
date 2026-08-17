import { NextRequest, NextResponse } from "next/server";
import { CmServerError, cmServerRequest } from "@/lib/server/cmServer";

const ACCESS_TOKEN_COOKIE = "cm_at";
const REFRESH_TOKEN_COOKIE = "cm_rt";
const ACCESS_TOKEN_MAX_AGE = 60 * 10;
const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30;

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

// Node-runtime equivalent of lib/server/session.ts's getSession() — that
// version uses next/headers's cookies(), which can only mutate cookies
// inside a Route Handler or Server Action, never during a page's own
// render. Proxy (formerly "Middleware", renamed in Next.js 16 — see
// node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md)
// runs before the page renders and uses NextRequest/NextResponse's own
// cookie APIs instead, so it's the one place that can both gate a
// protected route AND perform the single-use refresh-token rotation
// cm-server requires (see lib/server/session.ts's getSession() doc
// comment for why that rotation must always persist the new token).
export async function proxy(request: NextRequest) {
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (accessToken) return NextResponse.next();

  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken)
    return NextResponse.redirect(new URL("/login", request.url));

  try {
    const tokens = await cmServerRequest<AuthTokens>("/auth/refresh", {
      refreshToken,
    });
    const response = NextResponse.next();
    response.cookies.set(
      ACCESS_TOKEN_COOKIE,
      tokens.accessToken,
      cookieOptions(ACCESS_TOKEN_MAX_AGE),
    );
    response.cookies.set(
      REFRESH_TOKEN_COOKIE,
      tokens.refreshToken,
      cookieOptions(REFRESH_TOKEN_MAX_AGE),
    );
    return response;
  } catch (err) {
    const response = NextResponse.redirect(new URL("/login", request.url));
    if (err instanceof CmServerError) {
      response.cookies.delete(ACCESS_TOKEN_COOKIE);
      response.cookies.delete(REFRESH_TOKEN_COOKIE);
    }
    return response;
  }
}

export const config = {
  matcher: ["/welcome", "/onboarding/:path*"],
};
