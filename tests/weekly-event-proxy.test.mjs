import { afterEach, expect, test } from "bun:test";
import { NextRequest } from "next/server";
const originalUrl = process.env.CM_SERVER_URL;
process.env.CM_SERVER_URL ||= "http://weekly-test.invalid";
const { authenticatedProxy } = await import("../lib/server/authenticatedProxy"),
  routes = await import("../app/api/cm/[...path]/route");
if (originalUrl === undefined) delete process.env.CM_SERVER_URL;
else process.env.CM_SERVER_URL = originalUrl;
const old = globalThis.fetch;
afterEach(() => (globalThis.fetch = old));
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  W = "11111111-1111-4111-8111-111111111111",
  Q = "22222222-2222-4222-8222-222222222222";
let seq = 0;
const onboarding = {
  onboardingStatus: "completed",
  onboardingStep: "photos",
  profileStatus: "pending",
  dating: { started: true },
  friends: { started: false, completed: false },
  nextTraitQuestionId: null,
};
const current = () => ({
  state: "not_started",
  week: {
    id: W,
    theme: "Week",
    opensAt: new Date(Date.now() - 3600000).toISOString(),
    closesAt: new Date(Date.now() + 3600000).toISOString(),
    revealAt: new Date(Date.now() + 7200000).toISOString(),
  },
  questions: [
    {
      id: Q,
      prompt: "Question?",
      optionA: "First",
      optionB: "Second",
      position: 1,
      userChoice: null,
    },
  ],
  answeredCount: 0,
  matchId: null,
});
const jwt = (sub) =>
  `e30.${Buffer.from(JSON.stringify({ sub, exp: Math.floor(Date.now() / 1000) + 1800 })).toString("base64url")}.sig`;
const req = (path, method = "GET", body, subject = A, week = W) =>
  new NextRequest("http://localhost/api/cm/" + path, {
    method,
    headers: {
      cookie: `cm_at=${jwt(A)}; cm_rt=weekly-${++seq}`,
      "content-type": "application/json",
      ...(subject ? { "x-event-subject": subject } : {}),
      ...(week ? { "x-event-week": week } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
const ok = (data) => Response.json({ success: true, data });
test("weekly reads require a fresh same available Dating-complete account without Friends/profile/cap gates", async () => {
  let upstream = 0;
  globalThis.fetch = async (url) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "paused" })
      : String(url).endsWith("/onboarding/status")
        ? ok(onboarding)
        : (upstream++, ok(current()));
  for (const pin of [null, B])
    expect(
      (
        await authenticatedProxy(
          req("event-week/current", "GET", undefined, pin),
          "event-week/current",
          "GET",
        )
      ).status,
    ).toBe(409);
  expect(
    (
      await routes.GET(req("event-week/current"), {
        params: Promise.resolve({ path: ["event-week", "current"] }),
      })
    ).status,
  ).toBe(200);
  expect(upstream).toBe(1);
});
test("available Dating-only answers forward only exact choice JSON after current week/question preflight", async () => {
  const posted = [];
  globalThis.fetch = async (url, init) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "active" })
      : String(url).endsWith("/onboarding/status")
        ? ok(onboarding)
        : init.method === "GET"
          ? ok(current())
          : (posted.push(JSON.parse(init.body)), ok(current()));
  const r = await routes.POST(
    req("event-week/answers", "POST", { questionId: Q, choice: "b" }),
    { params: Promise.resolve({ path: ["event-week", "answers"] }) },
  );
  expect(r.status).toBe(200);
  expect(posted).toEqual([{ questionId: Q, choice: "b" }]);
});
test("wrong week, previously answered, closed or foreign question never writes", async () => {
  for (const kind of ["week", "answered", "closed", "question"]) {
    let writes = 0;
    const s = current();
    if (kind === "answered") {
      s.state = "awaiting_reveal";
      s.questions[0].userChoice = "a";
      s.answeredCount = 1;
    }
    if (kind === "closed") {
      s.week.closesAt = new Date(Date.now() - 1000).toISOString();
      s.state = "missed";
    }
    globalThis.fetch = async (url, init) =>
      String(url).endsWith("/users/me")
        ? ok({ id: A, status: "active" })
        : String(url).endsWith("/onboarding/status")
          ? ok(onboarding)
          : init.method === "GET"
            ? ok(s)
            : (writes++, ok(s));
    const r = await authenticatedProxy(
      req(
        "event-week/answers",
        "POST",
        { questionId: kind === "question" ? B : Q, choice: "a" },
        A,
        kind === "week" ? B : W,
      ),
      "event-week/answers",
      "POST",
    );
    expect(r.status).toBe(409);
    expect(writes).toBe(0);
  }
});
test("restriction/incomplete Dating and malformed body reject all event writes", async () => {
  for (const kind of [
    "restricted",
    "incomplete",
    "extra",
    "choice",
    "week-pin",
  ]) {
    let writes = 0;
    globalThis.fetch = async (url, init) =>
      String(url).endsWith("/users/me")
        ? ok({ id: A, status: kind === "restricted" ? "suspended" : "active" })
        : String(url).endsWith("/onboarding/status")
          ? ok(
              kind === "incomplete"
                ? {
                    ...onboarding,
                    onboardingStatus: "not_started",
                    onboardingStep: "not_started",
                  }
                : onboarding,
            )
          : init.method === "GET"
            ? ok(current())
            : (writes++, ok(current()));
    const body =
      kind === "extra"
        ? { questionId: Q, choice: "a", extra: 1 }
        : { questionId: Q, choice: kind === "choice" ? "c" : "a" };
    const r = await authenticatedProxy(
      req(
        "event-week/answers",
        "POST",
        body,
        A,
        kind === "week-pin" ? null : W,
      ),
      "event-week/answers",
      "POST",
    );
    expect(r.status).toBe(
      kind === "restricted" || kind === "incomplete" ? 403 : 400,
    );
    expect(writes).toBe(0);
  }
});
test("unsupported event routes, methods and status query strings never reach upstream", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return ok({});
  };
  for (const [path, method] of [
    ["event-week/join", "POST"],
    ["event-week/cancel", "POST"],
    ["event-week/answers", "PATCH"],
    ["event-week/results", "GET"],
    ["event-week/current?other=1", "GET"],
  ]) {
    const r = await routes[method](
      req(path, method, method === "GET" ? undefined : {}),
      { params: Promise.resolve({ path: path.split("?")[0].split("/") }) },
    );
    expect(r.status).toBeGreaterThanOrEqual(400);
  }
  expect(calls).toBe(0);
});
test("auth-only replay rechecks week/current answer and preserves its body", async () => {
  let writes = 0;
  const bodies = [];
  globalThis.fetch = async (url, init) =>
    String(url).endsWith("/auth/refresh")
      ? ok({
          accessToken: jwt(A),
          refreshToken: JSON.parse(init.body).refreshToken,
        })
      : String(url).endsWith("/users/me")
        ? ok({ id: A, status: "active" })
        : String(url).endsWith("/onboarding/status")
          ? ok(onboarding)
          : init.method === "GET"
            ? ok(current())
            : (bodies.push(JSON.parse(init.body)),
              ++writes === 1
                ? Response.json(
                    { success: false, error: "Expired" },
                    { status: 401 },
                  )
                : ok(current()));
  const r = await authenticatedProxy(
    req("event-week/answers", "POST", { questionId: Q, choice: "a" }),
    "event-week/answers",
    "POST",
  );
  expect(r.status).toBe(200);
  expect(bodies).toEqual([
    { questionId: Q, choice: "a" },
    { questionId: Q, choice: "a" },
  ]);
});

test("auth refresh cannot replay an answer into a new subject, new week or already answered question", async () => {
  for (const kind of ["subject", "week", "answer"]) {
    let writes = 0,
      refreshed = false;
    globalThis.fetch = async (url, init) => {
      const path = new URL(url).pathname;
      if (path === "/auth/refresh") {
        refreshed = true;
        return ok({
          accessToken: jwt(kind === "subject" ? B : A),
          refreshToken: JSON.parse(init.body).refreshToken,
        });
      }
      if (path === "/users/me")
        return ok({
          id: kind === "subject" && refreshed ? B : A,
          status: "active",
        });
      if (path === "/onboarding/status") return ok(onboarding);
      if (init.method === "GET") {
        const value = current();
        if (refreshed && kind === "week") value.week.id = B;
        if (refreshed && kind === "answer") {
          value.questions[0].userChoice = "b";
          value.answeredCount = 1;
          value.state = "awaiting_reveal";
        }
        return ok(value);
      }
      writes++;
      return Response.json(
        { success: false, error: "Expired" },
        { status: 401 },
      );
    };
    const response = await authenticatedProxy(
      req("event-week/answers", "POST", { questionId: Q, choice: "a" }),
      "event-week/answers",
      "POST",
    );
    expect(response.status).toBe(409);
    expect(writes).toBe(1);
  }
});

test("weekly malformed JSON and coerced choice arrays cannot become valid answers", async () => {
  let writes = 0;
  globalThis.fetch = async (url, init) =>
    String(url).endsWith("/users/me")
      ? ok({ id: A, status: "active" })
      : String(url).endsWith("/onboarding/status")
        ? ok(onboarding)
        : init.method === "GET"
          ? ok(current())
          : (writes++, ok(current()));
  const malformed = new NextRequest(
    "http://localhost/api/cm/event-week/answers",
    {
      method: "POST",
      headers: {
        cookie: `cm_at=${jwt(A)}; cm_rt=weekly-${++seq}`,
        "content-type": "application/json",
        "x-event-subject": A,
        "x-event-week": W,
      },
      body: "{broken",
    },
  );
  expect(
    (await authenticatedProxy(malformed, "event-week/answers", "POST")).status,
  ).toBe(400);
  expect(
    (
      await authenticatedProxy(
        req("event-week/answers", "POST", { questionId: Q, choice: ["a"] }),
        "event-week/answers",
        "POST",
      )
    ).status,
  ).toBe(400);
  expect(writes).toBe(0);
});
