import { afterEach, expect, test } from "bun:test";
import {
  getWeeklyStatus,
  submitWeeklyAnswer,
  getWeeklyMatches,
} from "../lib/weeklyEventApi";
import { isProtectedPath } from "../lib/authLifecycle";
const old = globalThis.fetch;
afterEach(() => (globalThis.fetch = old));
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  W = "11111111-1111-4111-8111-111111111111";
const none = {
  state: "none",
  week: null,
  questions: [],
  answeredCount: 0,
  matchId: null,
};
const ok = (data) => Response.json({ success: true, data });
const defer = () => {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
};
test("weekly direct routes participate in session protection", () => {
  expect(isProtectedPath("/weekly-event")).toBe(true);
  expect(isProtectedPath("/weekly-event/questions")).toBe(true);
  expect(isProtectedPath("/weekly-eventual")).toBe(false);
});
test("weekly reads coalesce only in flight for the same subject, with no persisted answer cache", async () => {
  const wait = defer();
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    await wait.promise;
    return ok(none);
  };
  const a = getWeeklyStatus(A),
    same = getWeeklyStatus(A),
    b = getWeeklyStatus(B);
  expect(a).toBe(same);
  expect(calls).toBe(2);
  wait.resolve();
  await Promise.all([a, same, b]);
  await getWeeklyStatus(A);
  expect(calls).toBe(3);
});
test("weekly writes keep the week pin separate from exact JSON and reject cross-view duplicate submission", async () => {
  const wait = defer(),
    calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    await wait.promise;
    return ok(none);
  };
  const pending = submitWeeklyAnswer(A, W, B, "b");
  await expect(submitWeeklyAnswer(A, W, B, "a")).rejects.toMatchObject({
    status: 409,
  });
  expect(calls).toHaveLength(1);
  expect(JSON.parse(calls[0].init.body)).toEqual({
    questionId: B,
    choice: "b",
  });
  expect(calls[0].init.headers["x-event-week"]).toBe(W);
  expect(calls[0].init.headers["x-event-subject"]).toBe(A);
  wait.resolve();
  await pending;
});
test("active event results paginate by source and reject ended rows or cursor loops", async () => {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return ok(
      String(url).includes("cursor=")
        ? {
            matches: [
              {
                id: B,
                status: "active",
                source: "event",
                otherParticipant: null,
              },
            ],
            nextCursor: null,
          }
        : {
            matches: [{ id: A, status: "active", source: "standard" }],
            nextCursor: "opaque+/=",
          },
    );
  };
  expect(await getWeeklyMatches(A)).toEqual([{ id: B, displayHandle: null }]);
  expect(calls[1]).toContain("cursor=opaque%2B%2F%3D");
  globalThis.fetch = async () =>
    ok({
      matches: [{ id: B, status: "ended", source: "event" }],
      nextCursor: null,
    });
  await expect(getWeeklyMatches(A)).rejects.toMatchObject({ status: 502 });
  globalThis.fetch = async () => ok({ matches: [], nextCursor: "repeated" });
  await expect(getWeeklyMatches(A)).rejects.toThrow("pagination");
});
test("an uncertain event write is never automatically replayed", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json(
      { success: false, error: "Unavailable" },
      { status: 503 },
    );
  };
  await expect(submitWeeklyAnswer(A, W, B, "a")).rejects.toMatchObject({
    status: 503,
    uncertain: true,
  });
  expect(calls).toBe(1);
});

test("a status read started before an answer cannot be reused as its post-write readback", async () => {
  const oldRead = defer();
  let reads = 0;
  globalThis.fetch = async (_url, init) => {
    if (init.method === "POST") return ok(none);
    if (++reads === 1) await oldRead.promise;
    return ok(none);
  };
  const before = getWeeklyStatus(A);
  await submitWeeklyAnswer(A, W, B, "a");
  const after = getWeeklyStatus(A);
  expect(after).not.toBe(before);
  expect(reads).toBe(2);
  oldRead.resolve();
  await Promise.all([before, after]);
});
