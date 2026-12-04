import { expect, test } from "bun:test";
import { NextRequest } from "next/server";
import { proxy } from "../proxy";
import { isProtectedPath } from "../lib/authLifecycle";
const M = "11111111-1111-4111-8111-111111111111";
test("cold notification entry preserves only a canonical local callback through sign-in", async () => {
  const target = "/notifications/open?type=message&matchId=" + M;
  const response = await proxy(new NextRequest("http://localhost" + target));
  const location = new URL(response.headers.get("location"));
  expect(location.pathname).toBe("/login");
  expect(location.searchParams.get("notification")).toBe(target);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(isProtectedPath("/activity")).toBe(true);
  expect(isProtectedPath("/notifications/open")).toBe(true);
  expect(isProtectedPath("/notifications-evil")).toBe(false);
});
test("invalid notification paths cannot smuggle an external callback and ordinary login behavior remains", async () => {
  for (const path of [
    "/notifications/open?type=message&matchId=" + M + "&next=https://evil.test",
    "/notifications/open?type=friend_request&type=message",
    "/matches",
  ]) {
    const response = await proxy(new NextRequest("http://localhost" + path));
    const location = new URL(response.headers.get("location"));
    expect(location.pathname).toBe("/login");
    expect(location.search).toBe("");
  }
});
