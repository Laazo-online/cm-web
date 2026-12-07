import { forgetModeCompletion } from "./modeCompletion";
import { cookies } from "next/headers";
import { AT, RT, age, cookieOptions, invalidate } from "./sessionCoordinator";

type AuthTokens = { accessToken: string; refreshToken: string };
export async function setSessionCookies(tokens: AuthTokens): Promise<void> {
  const store = await cookies();
  forgetModeCompletion(store.get(AT)?.value);
  invalidate(store.get(RT)?.value);
  store.set(AT, tokens.accessToken, cookieOptions(age(tokens.accessToken)));
  store.set(RT, tokens.refreshToken, cookieOptions(30 * 86400));
}
export async function clearSessionCookies(): Promise<void> { const store = await cookies(); forgetModeCompletion(store.get(AT)?.value); store.delete(AT); store.delete(RT); }
export async function getRefreshToken(): Promise<string | null> { return (await cookies()).get(RT)?.value ?? null; }
// Server Components can read the Proxy-forwarded request snapshot, never mutate it.
export async function getValidAccessToken(): Promise<string | null> { return (await cookies()).get(AT)?.value ?? null; }
export async function getSession() { return { authenticated: !!(await getValidAccessToken()) }; }
