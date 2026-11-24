import { afterAll, afterEach, expect, mock, test } from "bun:test";
const headersModule = { ...(await import("next/headers")) };
const token = subject => `e30.${Buffer.from(JSON.stringify({ sub: subject, exp: Math.floor(Date.now() / 1000) + 1800 })).toString("base64url")}.signature`;
let currentToken = token("first");
mock.module("next/headers", () => ({ cookies: async () => ({ get: name => name === "cm_at" ? { value: currentToken } : undefined, set() {}, delete() {} }) }));
const originalServerUrl = process.env.CM_SERVER_URL;
process.env.CM_SERVER_URL ||= "http://onboarding-test.invalid";
const route = await import("../app/api/onboarding/[...path]/route");
if (originalServerUrl === undefined) delete process.env.CM_SERVER_URL; else process.env.CM_SERVER_URL = originalServerUrl;
const api = await import("../lib/onboarding");
const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
afterAll(() => { mock.module("next/headers", () => headersModule); });
test("proxy rejects changed subject before forwarding scoped writes and accepts same subject and unscoped calls", async () => {
  let calls = 0, currentPath = ""; globalThis.fetch = async url => { calls++; const path = String(url); if (path.endsWith("/users/me")) return Response.json({success:true,data:{id:"first",status:"active"}}); if (path.endsWith("/onboarding/status")) return Response.json({success:true,data:{onboardingStatus:"in_progress",profileStatus:"pending",onboardingStep: currentPath === "profile-basics" ? "not_started" : currentPath === "answers/open" ? "profile_basics" : currentPath.startsWith("photos/") ? "photos" : "trait_select", dating:{started:true},friends:{started:false,completed:false}}}); return Response.json({ success: true, data: {} }); };
  const { NextRequest } = await import("next/server");
  const request = marker => new NextRequest("http://localhost/api/onboarding/x", { method: "POST", headers: { "content-type": "application/json", cookie: `cm_at=${currentToken}`, ...(marker ? { "x-onboarding-subject": marker } : {}) }, body: "{}" });
  for (const path of ["answers/trait", "photos/upload-urls", "photos/complete", "start", "profile-basics", "answers/open", "friends/start", "friends/answers"]) {
    currentPath = path; const context = { params: Promise.resolve({ path: path.split("/") }) };
    currentToken = token("second"); expect((await route.POST(request("first"), context)).status).toBe(409); expect(calls).toBe(0);
    currentToken = token("first"); expect((await route.POST(request("first"), context)).status).toBe(200); calls = 0;
  }
  expect((await route.POST(request(), { params: Promise.resolve({ path: ["answers", "open"] }) })).status).toBe(409); expect(calls).toBe(0);
});
test("answer wrapper sends exact scoped payload and rejects malformed acknowledgements", async () => {
  let response = { onboardingStep: "trait_select", percentage: 23 }; let observed;
  globalThis.fetch = async (url, init) => { observed = { url, init }; return Response.json({ success: true, data: response }); };
  expect((await api.submitTraitAnswer("first", "q1", "b")).data).toEqual(response);
  expect(observed.url).toBe("/api/onboarding/answers/trait"); expect(observed.init.headers["x-onboarding-subject"]).toBe("first"); expect(JSON.parse(observed.init.body)).toEqual({ questionId: "q1", choice: "b" });
  for (response of [null, {}, { onboardingStep: "photos", percentage: 25 }, { onboardingStep: "trait_select", percentage: 101 }]) expect((await api.submitTraitAnswer("first", "q1", "b")).error).toBeTruthy();
});
