import { afterEach, expect, test } from "bun:test";
import { beginAuthTransition, endAuthTransition } from "../lib/authLifecycle";
import { clearDatingThread, clearFriendThread } from "../lib/pageCache";
import {
  clearWarning, clearWarnings, hasRecentReply, recordWarning, subscribeWarnings, warningFor,
} from "../lib/datingWarnings";

const event = { matchId: "a", gracePeriodMs: 86_400_000 };
afterEach(clearWarnings);

test("malformed events and silence alone do not create a warning", () => {
  for (const value of [null, {}, { ...event, matchId: "" }, { ...event, gracePeriodMs: 0 },
    { ...event, gracePeriodMs: "24h" }, { ...event, gracePeriodMs: Infinity }]) {
    recordWarning(value);
  }
  expect(warningFor("a")).toBeUndefined();
  expect(warningFor("")).toBeUndefined();
});

test("warnings reach open and revisited Dating threads and clear independently", () => {
  const snapshots = [];
  const stop = subscribeWarnings(() => snapshots.push(warningFor("a")));
  recordWarning(event);
  stop();
  expect(snapshots).toEqual([expect.any(Number)]);
  clearFriendThread("a");
  clearDatingThread("b");
  expect(warningFor("a")).toBe(snapshots[0]);
  recordWarning({ ...event, matchId: "b" });
  clearWarning("a");
  expect(warningFor("a")).toBeUndefined();
  expect(warningFor("b")).toEqual(expect.any(Number));
  clearDatingThread("b");
  expect(warningFor("b")).toBeUndefined();
  expect(snapshots).toHaveLength(1);
});

test("restored history only resolves a recent confirmed reply for this match", () => {
  const now = Date.now();
  const recent = { matchId: "a", createdAt: new Date(now).toISOString(), status: "sent" };
  const old = { ...recent, createdAt: new Date(now - 49 * 3600_000).toISOString() };
  expect(hasRecentReply("a", now, [])).toBe(false);
  expect(hasRecentReply("a", now, [old, { ...recent, matchId: "b" }])).toBe(false);
  for (const status of ["sending", "error", "unconfirmed"]) {
    expect(hasRecentReply("a", now, [old, { ...recent, status }])).toBe(false);
  }
  expect(hasRecentReply("a", now, [old, recent])).toBe(true);
});

test("account changes clear warnings before the next session", async () => {
  recordWarning(event);
  const ticket = await beginAuthTransition();
  try {
    expect(warningFor("a")).toBeUndefined();
  } finally {
    endAuthTransition(ticket);
  }
});
