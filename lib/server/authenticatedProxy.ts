import { NextRequest, NextResponse } from "next/server";
import { AT, RT, age, cookieOptions, resolve, track, type Result } from "./sessionCoordinator";
import { CmServerError, cmServerAuthedRequest } from "./cmServer";
function reply(body: unknown, status = 200) { return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } }); }
function subject(token: string): string | null { try { const x = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()); return typeof x.sub === "string" && x.sub ? x.sub : null; } catch { return null; } }
function write(response: NextResponse, result: Result, current: () => boolean) {
  if (!current()) return;
  if (result.kind === "ok" && result.update) { response.cookies.set(AT, result.update.accessToken, cookieOptions(age(result.update.accessToken))); response.cookies.set(RT, result.update.refreshToken, cookieOptions(30*86400)); }
  if (result.kind === "invalid") { response.cookies.delete(AT); response.cookies.delete(RT); }
}
export async function sessionEndpoint(request: NextRequest, socket = false) {
  const refresh = request.cookies.get(RT)?.value, tracking = track(refresh), current = tracking.current;
  try {
  const result = await resolve(request.cookies.get(AT)?.value, refresh, current, socket && request.nextUrl.searchParams.get("force") === "1");
  const response = result.kind === "ok" ? reply(socket ? { success: true, data: { accessToken: result.token } } : { authenticated: true }) : result.kind === "invalid" ? reply({ authenticated: false, code: "SESSION_INVALID" }, 401) : reply({ error: "Session temporarily unavailable.", code: "SESSION_UNAVAILABLE" }, 503);
  write(response, result, current); return response;
  } finally { tracking.release(); }
}
export async function authenticatedProxy(request: NextRequest, path: string, method: "GET" | "POST", onboarding = false) {
  const refresh = request.cookies.get(RT)?.value, tracking = track(refresh, onboarding && path === "friends/answers" ? 145000 : undefined), current = tracking.current;
  try {
  let result = await resolve(request.cookies.get(AT)?.value, refresh, current);
  const body = method === "POST" ? await request.json().catch(() => ({})) : undefined;
  let data: unknown, token = "", err: unknown;
  for (let attempt = 0; attempt < 2 && result.kind === "ok" && current(); attempt++) {
    token = result.token;
    const scoped = onboarding && ["questions/trait", "answers/trait", "photos/upload-urls", "photos/complete", "start", "profile-basics", "answers/open", "friends/questions", "friends/start", "friends/answers"].includes(path);
    if (scoped && (!subject(token) || request.headers.get("x-onboarding-subject") !== subject(token))) { err = new CmServerError("Your session changed. Please restart onboarding.", 409); break; }
    try { data = await cmServerAuthedRequest(`${onboarding ? "/onboarding/" : "/"}${path}${request.nextUrl.search}`, { method, accessToken: token, body }); err = undefined; break; }
    catch (e) {
      err = e;
      if (!(e instanceof CmServerError && e.status === 401) || attempt || !current()) break;
      result = await resolve(undefined, refresh, current, true);
    }
  }
  let response: NextResponse;
  if (!current() || result.kind === "stale" || result.kind === "unavailable") response = reply({ success: false, error: "Session temporarily unavailable.", code: "SESSION_UNAVAILABLE" }, 503);
  else if (result.kind === "invalid") response = reply({ success: false, error: "Not authenticated.", code: "SESSION_INVALID" }, 401);
  else if (err) response = reply({ success: false, error: err instanceof Error ? err.message : "Request failed.", ...(err instanceof CmServerError && err.status === 401 ? { code: "OPERATION_REJECTED" } : {}) }, err instanceof CmServerError ? err.status : 500);
  else { response = reply({ success: true, data }); if (onboarding && path === "status" && subject(token)) response.headers.set("x-onboarding-subject", subject(token)!); }
  write(response, result, current); return response;
  } finally { tracking.release(); }
}
