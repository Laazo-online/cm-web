import { afterEach, expect, test } from "bun:test";
import { NextRequest } from "next/server";
const oldUrl = process.env.CM_SERVER_URL;
process.env.CM_SERVER_URL ||= "http://friends-test.invalid";
const { authenticatedProxy } = await import("../lib/server/authenticatedProxy");
const routes = await import("../app/api/cm/[...path]/route");
if (oldUrl === undefined) delete process.env.CM_SERVER_URL;
else process.env.CM_SERVER_URL = oldUrl;
const old = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = old;
});
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  R = "11111111-1111-4111-8111-111111111111",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
let seq = 0;
const status = {
  onboardingStatus: "not_started",
  onboardingStep: "not_started",
  profileStatus: "pending",
  dating: { started: false },
  friends: { started: true, completed: true },
  nextTraitQuestionId: null,
};
const jwt = (sub) =>
  `e30.${Buffer.from(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 1800 })).toString("base64url")}.sig`;
const req = (path, method = "GET", body, pin = A) =>
  new NextRequest("http://localhost/api/cm/" + path, {
    method,
    headers: {
      cookie: `cm_at=${jwt(A)}; cm_rt=friends-${++seq}`,
      "content-type": "application/json",
      ...(pin ? { "x-friends-subject": pin } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const ok = (data) => Response.json({ success: true, data });
test("Friends-only reads/writes require the initiating subject and fresh Friends completion without Dating setup", async () => {
  let writes = 0;
  globalThis.fetch = async (url, init) => {
    if (init.method !== "GET") writes++;
    return ok(
      String(url).endsWith("/users/me")
        ? { id: A, status: "active" }
        : String(url).endsWith("/onboarding/status")
          ? status
          : {},
    );
  };
  for (const pin of [undefined, B]) {
    const r = await authenticatedProxy(
      req("friend-matches", "GET", undefined, pin === undefined ? null : pin),
      "friend-matches",
      "GET",
    );
    expect(r.status).toBe(409);
  }
  const r = await routes.POST(req(`friend-matches/${R}/accept`, "POST", {}), {
    params: Promise.resolve({ path: ["friend-matches", R, "accept"] }),
  });
  expect(r.status).toBe(200);
  expect(writes).toBe(1);
});
test("unsupported Friends mutation paths/methods never reach upstream", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return ok({});
  };
  for (const [path, method] of [
    [`friend-matches/${R}/cancel`, "POST"],
    [`friend-matches/${R}`, "DELETE"],
    [`friend-matches/${R}/accept`, "PATCH"],
    ["friend-matches/not-an-id/accept", "POST"],
  ]) {
    const r = await routes[method](req(path, method, {}), {
      params: Promise.resolve({ path: path.split("/") }),
    });
    expect(r.status).toBe(405);
  }
  expect(calls).toBe(0);
});
test("sender conflicts preserve only supported actionable details and daily cap codes", async () => {
  globalThis.fetch = async (url) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "active" })
      : String(url).endsWith("/onboarding/status")
        ? ok(status)
        : Response.json(
            {
              success: false,
              error: "Already connected",
              code: "ALREADY_REQUESTED",
              details: {
                action: "open_chat",
                friendMatchId: R,
                secret: "discard",
              },
            },
            { status: 409 },
          );
  const r = await routes.POST(
    req("friend-matches", "POST", { recipientId: B, messageText: "hello" }),
    { params: Promise.resolve({ path: ["friend-matches"] }) },
  );
  expect(r.status).toBe(409);
  expect(await r.json()).toEqual({
    success: false,
    error: "Already connected",
    code: "ALREADY_REQUESTED",
    details: { action: "open_chat", friendMatchId: R },
  });
});

test("restricted and incomplete accounts cannot reach Friends reads or writes", async () => {
  for (const [availability, complete] of [
    ["suspended", true],
    ["deleted", true],
    ["active", false],
  ]) {
    let forwarded = 0;
    globalThis.fetch = async (url) =>
      String(url).endsWith("/users/me")
        ? ok({ id: A, status: availability })
        : String(url).endsWith("/onboarding/status")
          ? ok({ ...status, friends: { started: true, completed: complete } })
          : (forwarded++, ok({}));
    for (const method of ["GET", "POST"]) {
      const r = await authenticatedProxy(
        req(
          "friend-matches",
          method,
          method === "POST"
            ? { recipientId: B, messageText: "hello" }
            : undefined,
        ),
        "friend-matches",
        method,
      );
      expect(r.status).toBe(403);
    }
    expect(forwarded).toBe(0);
  }
});
test("invalid or malformed lifecycle JSON is never interpreted as an empty deliberate action", async () => {
  let forwarded = 0;
  globalThis.fetch = async (url) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "active" })
      : String(url).endsWith("/onboarding/status")
        ? ok(status)
        : (forwarded++, ok({}));
  for (const body of ["{", "null", "[]", '{"reason":"inactive"}']) {
    const source = req(`friend-matches/${R}/accept`, "POST", {});
    const request = new NextRequest(source.url, {
      method: "POST",
      headers: source.headers,
      body,
    });
    const r = await authenticatedProxy(
      request,
      `friend-matches/${R}/accept`,
      "POST",
    );
    expect(r.status).toBe(400);
  }
  expect(forwarded).toBe(0);
});
test("daily cap is forwarded without replaying the write and valid payload is preserved", async () => {
  let writes = 0,
    payload;
  globalThis.fetch = async (url, init) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "paused" })
      : String(url).endsWith("/onboarding/status")
        ? ok(status)
        : (writes++,
          (payload = JSON.parse(init.body)),
          Response.json(
            {
              success: false,
              error: "Daily cap reached",
              code: "DAILY_CAP_REACHED",
            },
            { status: 429 },
          ));
  const body = {
    recipientId: B,
    messageText: Array(100).fill("weekend").join(" \n\t"),
  };
  const tooLong = await authenticatedProxy(
    req("friend-matches", "POST", {
      ...body,
      messageText: `${body.messageText} extra`,
    }),
    "friend-matches",
    "POST",
  );
  expect(tooLong.status).toBe(400);
  expect(writes).toBe(0);
  const r = await authenticatedProxy(
    req("friend-matches", "POST", body),
    "friend-matches",
    "POST",
  );
  expect(r.status).toBe(429);
  expect((await r.json()).code).toBe("DAILY_CAP_REACHED");
  expect(writes).toBe(1);
  expect(payload).toEqual(body);
});
test("401 refresh rechecks the original subject before a lifecycle write can replay", async () => {
  let writes = 0;
  globalThis.fetch = async (url, init) =>
    String(url).endsWith("/auth/refresh")
      ? ok({
          accessToken: jwt(B),
          refreshToken: JSON.parse(init.body).refreshToken,
        })
      : String(url).endsWith("/users/me")
        ? ok({ id: A, status: "active" })
        : String(url).endsWith("/onboarding/status")
          ? ok(status)
          : (writes++,
            Response.json(
              { success: false, error: "Expired" },
              { status: 401 },
            ));
  const r = await authenticatedProxy(
    req(`friend-matches/${R}/accept`, "POST", {}),
    `friend-matches/${R}/accept`,
    "POST",
  );
  expect(r.status).toBe(409);
  expect(writes).toBe(1);
});

test("same-subject auth refresh preserves the exact lifecycle body and query", async () => {
  const payload = { reason: "other", details: "keep this exact text" };
  const forwarded = [];
  let attempts = 0;
  globalThis.fetch = async (url, init) =>
    String(url).endsWith("/auth/refresh")
      ? ok({
          accessToken: jwt(A),
          refreshToken: JSON.parse(init.body).refreshToken,
        })
      : String(url).endsWith("/users/me")
        ? ok({ id: A, status: "active" })
        : String(url).endsWith("/onboarding/status")
          ? ok(status)
          : (forwarded.push({ url: String(url), body: JSON.parse(init.body) }),
            ++attempts === 1
              ? Response.json(
                  { success: false, error: "Expired" },
                  { status: 401 },
                )
              : ok({}));
  const source = req(
    `friend-matches/${R}/report?qa=preserved`,
    "POST",
    payload,
  );
  const r = await authenticatedProxy(
    source,
    `friend-matches/${R}/report`,
    "POST",
  );
  expect(r.status).toBe(200);
  expect(forwarded).toHaveLength(2);
  expect(forwarded[0]).toEqual(forwarded[1]);
  expect(forwarded[0].body).toEqual(payload);
  expect(forwarded[0].url).toContain("?qa=preserved");
});

test("Friends history/pitch BFF paths keep subject and opaque cursors scoped", async () => {
  let calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, headers: init.headers });
    return ok(
      String(url).endsWith("/users/me")
        ? { id: A, status: "active" }
        : String(url).endsWith("/onboarding/status")
          ? status
          : String(url).includes("/messages")
            ? { messages: [], nextCursor: null }
            : null,
    );
  };
  for (const suffix of ["messages?cursor=opaque%2B%2F%3D", "pitch"]) {
    const path = `friend-matches/${R}/${suffix}`;
    const r = await authenticatedProxy(
      req(path),
      "friend-matches/" + R + "/" + suffix.split("?")[0],
      "GET",
    );
    expect(r.status).toBe(200);
    expect(calls.at(-1).url).toContain(suffix);
  }
  const forbidden = await authenticatedProxy(
    req(`friend-matches/${R}/messages`, "GET", undefined, B),
    `friend-matches/${R}/messages`,
    "GET",
  );
  expect(forbidden.status).toBe(409);
});

test("Explore reads/opened/report require the initiating Friends account and forward exact supported bodies", async () => {
  let calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({
      url: String(url),
      method: init.method,
      body: init.body ? JSON.parse(init.body) : undefined,
    });
    return ok(
      String(url).endsWith("/users/me")
        ? { id: A, status: "active" }
        : String(url).endsWith("/onboarding/status")
          ? status
          : { reportId: R },
    );
  };
  for (const action of ["opened", "report"]) {
    const path = `explore/candidates/${B}/${action}`,
      body =
        action === "report" ? { reason: "other", details: "a report" } : {};
    const r = await routes.POST(req(path, "POST", body), {
      params: Promise.resolve({ path: path.split("/") }),
    });
    expect(r.status).toBe(200);
    expect(calls.at(-1).body).toEqual(body);
  }
  const missing = await authenticatedProxy(
    req("explore/status", "GET", undefined, null),
    "explore/status",
    "GET",
  );
  expect(missing.status).toBe(409);
});
test("Explore unsupported mutations and invalid GET queries never reach the upstream card-serving endpoint", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return ok({});
  };
  for (const path of [
    "explore/cards",
    "explore/candidates/" + B + "/block",
    "explore/candidates/not-id/opened",
  ]) {
    const r = await routes.POST(req(path, "POST", {}), {
      params: Promise.resolve({ path: path.split("/") }),
    });
    expect(r.status).toBe(405);
  }
  for (const path of [
    "explore/cards?cursor=-1",
    "explore/cards?cursor=1.2",
    "explore/cards?cursor=0&cursor=4",
    "explore/status?cursor=0",
    "explore/secret",
  ]) {
    const r = await routes.GET(req(path), {
      params: Promise.resolve({ path: path.split("?")[0].split("/") }),
    });
    expect(r.status).toBeGreaterThanOrEqual(400);
  }
  expect(calls).toBe(0);
});

test("Explore body validation rejects self reports/open events including case-variant UUIDs and malformed reports", async () => {
  let writes = 0;
  globalThis.fetch = async (url) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "active" })
      : String(url).endsWith("/onboarding/status")
        ? ok(status)
        : (writes++, ok({}));
  for (const [id, kind, body] of [
    [A, "report", { reason: "spam" }],
    [A.toUpperCase(), "report", { reason: "spam" }],
    [A.toUpperCase(), "opened", {}],
    [B, "report", { reason: "unknown" }],
    [B, "report", { reason: "spam", extra: "no" }],
    [B, "opened", { reason: "spam" }],
  ]) {
    const path = `explore/candidates/${id}/${kind}`;
    const r = await routes.POST(req(path, "POST", body), {
      params: Promise.resolve({ path: path.split("/") }),
    });
    expect(r.status).toBe(400);
  }
  expect(writes).toBe(0);
});
