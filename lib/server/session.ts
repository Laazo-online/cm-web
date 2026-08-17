import { cookies } from "next/headers";
import { CmServerError, cmServerRequest } from "./cmServer";

const ACCESS_TOKEN_COOKIE = "cm_at";
const REFRESH_TOKEN_COOKIE = "cm_rt";
const ACCESS_TOKEN_MAX_AGE = 60 * 10; // 10 minutes — real enforcement is the JWT's own expiry
const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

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

export async function setSessionCookies(tokens: AuthTokens): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(
    ACCESS_TOKEN_COOKIE,
    tokens.accessToken,
    cookieOptions(ACCESS_TOKEN_MAX_AGE),
  );
  cookieStore.set(
    REFRESH_TOKEN_COOKIE,
    tokens.refreshToken,
    cookieOptions(REFRESH_TOKEN_MAX_AGE),
  );
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
}

export async function getRefreshToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

// If cm_at is missing (expired or never set), attempts one silent refresh
// via cm_rt. cm-server's refresh tokens are single-use and rotate on every
// call — setSessionCookies below MUST run on every successful refresh so
// cm_rt always holds the latest rotated token. Skipping that would make the
// next refresh attempt look like replay of an already-used token, which
// cm-server treats as theft and revokes the whole session family (see
// Global Constraints in the plan this belongs to).
//
// Returns the token itself (not just a boolean) so callers that need to
// forward it — the /api/onboarding/[...path] proxy, the onboarding entry
// page's server-side status fetch — don't have to re-read the cookie
// themselves and risk missing a just-rotated value.
export async function getValidAccessToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;
  if (accessToken) return accessToken;

  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) return null;

  try {
    const tokens = await cmServerRequest<AuthTokens>("/auth/refresh", {
      refreshToken,
    });
    await setSessionCookies(tokens);
    return tokens.accessToken;
  } catch (err) {
    if (err instanceof CmServerError) await clearSessionCookies();
    return null;
  }
}

export async function getSession(): Promise<{ authenticated: boolean }> {
  return { authenticated: (await getValidAccessToken()) !== null };
}
