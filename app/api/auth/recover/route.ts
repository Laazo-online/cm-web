import { NextRequest, NextResponse } from "next/server";
import { AT, RT, age, cookieOptions, resolve, track } from "@/lib/server/sessionCoordinator";
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get("return") || "";
  const path = raw.split("?")[0];
  if (/[\\\x00-\x1f\x7f]/.test(raw) || /%(?:2f|5c|0[0-9a-f]|1[0-9a-f]|7f)/i.test(path)) return new NextResponse("Invalid return path", { status: 400, headers: { "Cache-Control": "no-store" } });
  let target: URL;
  try { target = new URL(raw, request.url); } catch { return new NextResponse("Invalid return path", { status: 400, headers: { "Cache-Control": "no-store" } }); }
  if (!raw.startsWith("/") || raw.startsWith("//") || target.origin !== request.nextUrl.origin || !(/^\/(matches|onboarding|friends|explore|weekly-event|activity|notifications)(\/|$)/.test(target.pathname) || target.pathname === "/welcome") || target.searchParams.has("__cm_retry")) return new NextResponse("Invalid return path", { status: 400, headers: { "Cache-Control": "no-store" } });
  const rt = request.cookies.get(RT)?.value, tracking = track(rt), current = tracking.current;
  try {
  const result = await resolve(request.cookies.get(AT)?.value, rt, current, true);
  if (result.kind === "invalid") { const response = NextResponse.redirect(new URL("/login", request.url)); if (current()) { response.cookies.delete(AT); response.cookies.delete(RT); } response.headers.set("Cache-Control", "no-store"); return response; }
  if (result.kind !== "ok" || !current()) return new NextResponse('<!doctype html><html><head><title>Session unavailable</title></head><body><main><p>Session temporarily unavailable.</p><a href="">Try again</a></main></body></html>', { status: 503, headers: { "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8" } });
  target.searchParams.set("__cm_retry", "1"); const response = NextResponse.redirect(target);
  if (result.update && current()) { response.cookies.set(AT, result.update.accessToken, cookieOptions(age(result.update.accessToken))); response.cookies.set(RT, result.update.refreshToken, cookieOptions(30 * 86400)); }
  response.headers.set("Cache-Control", "no-store"); return response;
  } finally { tracking.release(); }
}
