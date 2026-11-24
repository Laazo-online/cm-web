import { afterAll, afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

const writes = [];
const originalHeaders = { ...(await import("next/headers")) };
mock.module("next/headers", () => ({ cookies: async () => ({ get: () => undefined, set: (name, value) => writes.push([name, value]) }) }));
const originalServerUrl = process.env.CM_SERVER_URL;
process.env.CM_SERVER_URL = "http://signup-test.invalid";
const { POST } = await import("../app/api/auth/signup-complete/route");
if (originalServerUrl === undefined) delete process.env.CM_SERVER_URL;
else process.env.CM_SERVER_URL = originalServerUrl;
const requests = [];
let upstreamStatus = 200;
let upstreamBody = { success: true, data: { accessToken: "access", refreshToken: "refresh" } };
const originalFetch = globalThis.fetch;
beforeEach(() => {
  requests.length = 0;
  writes.length = 0;
  upstreamStatus = 200;
  upstreamBody = { success: true, data: { accessToken: "access", refreshToken: "refresh" } };
  globalThis.fetch = (async (url, init) => {
    requests.push({ url: String(url), init });
    return Response.json(upstreamBody, { status: upstreamStatus });
  });
});
const body = { email: "test@university.in", password: "Password1!", dateOfBirth: "2000-02-29" };
function call(data, token = "verified-token") {
  return POST(new Request("http://localhost/api/auth/signup-complete", {
    method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(data),
  }));
}
describe("signup completion route", () => {
  test("forwards the verified token and exact payload and sets cookies after success", async () => {
    const response = await call(body);
    expect(response.status).toBe(200);
    expect(requests).toHaveLength(1);
    expect(new URL(requests[0].url).pathname).toBe("/auth/signup/complete");
    expect(requests[0].init.headers).toMatchObject({ Authorization: "Bearer verified-token" });
    expect(JSON.parse(requests[0].init.body)).toEqual(body);
    expect(writes).toEqual([["cm_at", "access"], ["cm_rt", "refresh"]]);
  });
  test("requires verified token before contacting upstream", async () => {
    expect((await call(body, "")).status).toBe(401);
    expect(requests).toHaveLength(0); expect(writes).toHaveLength(0);
  });
  test.each([undefined, "", "2001-02-29", "2000-13-01", "2000-04-31", "2000-2-01"])('rejects invalid DOB %s', async (dateOfBirth) => {
    expect((await call({ ...body, dateOfBirth })).status).toBe(400);
    expect(requests).toHaveLength(0); expect(writes).toHaveLength(0);
  });
  test("forwards a valid underage date for server authority", async () => {
    upstreamStatus = 400; upstreamBody = { success: false, error: "You must be at least 18 years old" };
    const response = await call({ ...body, dateOfBirth: "2015-01-01" });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("You must be at least 18 years old");
    expect(JSON.parse(requests[0].init.body).dateOfBirth).toBe("2015-01-01");
    expect(writes).toHaveLength(0);
  });
  test.each([[400, "Invalid signup"], [401, "Verification expired"]])("propagates upstream %i errors", async (status, error) => {
    upstreamStatus = status; upstreamBody = { success: false, error };
    const response = await call(body);
    expect(response.status).toBe(status); expect((await response.json()).error).toBe(error);
    expect(writes).toHaveLength(0);
  });
});
afterEach(() => { globalThis.fetch = originalFetch; writes.length = 0; });
afterAll(() => { mock.module("next/headers", () => originalHeaders); });
