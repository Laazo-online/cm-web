import { notificationEntry, notificationTarget } from "@/lib/activity";
import { NextRequest, NextResponse } from "next/server";
import { AT, RT, age, cookieOptions, resolve, track } from "@/lib/server/sessionCoordinator";
export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.delete("x-cm-retry"); headers.delete("x-cm-return");
  headers.set("x-cm-return", request.nextUrl.pathname + request.nextUrl.search);
  if (request.nextUrl.searchParams.has("__cm_retry")) headers.set("x-cm-retry", "1");
  const refresh = request.cookies.get(RT)?.value, tracking = track(refresh), current = tracking.current;
  try {
  const result = await resolve(request.cookies.get(AT)?.value, refresh, current);
  if (request.nextUrl.pathname === "/login") {
    if (result.kind !== "ok") return NextResponse.next();
    const destination = notificationEntry(request.nextUrl.searchParams.get("notification")) ?? "/onboarding";
    const response = NextResponse.redirect(new URL(destination, request.url));
    if (result.update && current()) {
      response.cookies.set(AT, result.update.accessToken, cookieOptions(age(result.update.accessToken)));
      response.cookies.set(RT, result.update.refreshToken, cookieOptions(30 * 86400));
    }
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
  if (result.kind !== "ok") {
    if (result.kind === "invalid") {
      const response = request.method === "GET" || request.method === "HEAD" ? NextResponse.redirect(new URL(request.nextUrl.pathname === "/notifications/open" && notificationTarget(request.nextUrl.searchParams, true) ? `/login?notification=${encodeURIComponent(notificationTarget(request.nextUrl.searchParams, true)!.entry)}` : "/login", request.url)) : new NextResponse("Not authenticated.", { status: 401 });
      if (current()) { response.cookies.delete(AT); response.cookies.delete(RT); }
      response.headers.set("Cache-Control", "no-store"); return response;
    }
    return new NextResponse('<!doctype html><html><head><title>Session unavailable</title></head><body><main><p>Session temporarily unavailable.</p><a href="">Try again</a></main></body></html>', { status: 503, headers: { "Cache-Control": "no-store", "Content-Type": "text/html; charset=utf-8" } });
  }
  if (result.update && current()) {
    const unrelated = (request.headers.get("cookie") ?? "").split(";").filter(part => { const name = part.split("=", 1)[0].trim(); return name && name !== AT && name !== RT; });
    headers.set("cookie", [...unrelated, `${AT}=${result.update.accessToken}`, `${RT}=${result.update.refreshToken}`].join("; "));
  }
  const response = NextResponse.next({ request: { headers } });
  if (result.update && current()) { response.cookies.set(AT, result.update.accessToken, cookieOptions(age(result.update.accessToken))); response.cookies.set(RT, result.update.refreshToken, cookieOptions(30 * 86400)); }
  response.headers.set("Cache-Control", "no-store"); return response;
  } finally { tracking.release(); }
}
export const config = { matcher: ["/login", "/matches/:path*", "/friends/:path*", "/explore/:path*", "/weekly-event/:path*", "/activity/:path*", "/notifications/:path*", "/welcome", "/onboarding/:path*"] };
