import { expect, test } from "bun:test";
import {
  notificationTarget,
  notificationEntry,
  notificationFromEvent,
  ActivityStore,
} from "../lib/activity";
import { SocketEligibility } from "../lib/socketEligibility";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  M = "11111111-1111-4111-8111-111111111111";
test("notification destinations map only supported types and own ID namespaces", () => {
  for (const [type, key, path] of [
    ["match", "matchId", "/matches/"],
    ["message", "matchId", "/matches/"],
    ["event_match", "matchId", "/matches/"],
    ["friend_message", "friendMatchId", "/friends/"],
    ["friend_match_accepted", "friendMatchId", "/friends/"],
  ]) {
    const target = notificationTarget(new URLSearchParams({ type, [key]: M }));
    expect(target.path).toBe(path + M);
    expect(notificationEntry(target.entry)).toBe(target.entry);
  }
  for (const [type, path] of [
    ["friend_request", "/friends"],
    ["explore_rotation", "/explore"],
    ["event_no_match", "/weekly-event"],
  ])
    expect(notificationTarget(new URLSearchParams({ type })).path).toBe(path);
});
test("notification entry rejects open redirects, encoded paths, duplicate/foreign keys and invalid IDs", () => {
  for (const raw of [
    "https://evil.test/notifications/open?type=friend_request",
    "//evil.test",
    "/matches/" + M,
    "/notifications/open?type=message&matchId=../../bad",
    "/notifications/open?type=message&matchId=" + M + "&url=https://evil.test",
    "/notifications/open?type=friend_request&type=message",
    "/notifications/open?type=friend_request#x",
    "/notifications/open?type=message&friendMatchId=" + M,
    "/notifications%2fopen?type=friend_request",
    "/notifications/open?type=unknown",
  ])
    expect(notificationEntry(raw)).toBeNull();
});
test("realtime updates retain generic destinations, ignore own/current messages and malformed events", () => {
  const payload = {
    id: "message-1",
    matchId: M,
    senderUserId: B,
    createdAt: new Date().toISOString(),
    content: "private text",
    handle: "private handle",
  };
  const row = notificationFromEvent("message:new", payload, A, "/matches");
  expect(row.label).toBe("New Dating message");
  expect(JSON.stringify(row)).not.toContain("private");
  expect(
    notificationFromEvent(
      "message:new",
      { ...payload, senderUserId: A },
      A,
      "/matches",
    ),
  ).toBeNull();
  expect(
    notificationFromEvent("message:new", payload, A, "/matches/" + M),
  ).toBeNull();
  expect(
    notificationFromEvent(
      "message:new",
      { ...payload, matchId: "bad" },
      A,
      "/matches",
    ),
  ).toBeNull();
  expect(
    notificationFromEvent(
      "friend_match:updated",
      { friendMatchId: M, status: "rejected", actorUserId: B },
      A,
      "/friends",
    ),
  ).toBeNull();
  expect(
    notificationFromEvent(
      "friend_match:updated",
      { friendMatchId: M, status: "accepted", actorUserId: A },
      A,
      "/friends",
    ),
  ).toBeNull();
  expect(
    notificationFromEvent(
      "friend_request:received",
      { friendMatchId: M, senderId: B },
      A,
      "/matches",
    ).path,
  ).toBe("/friends");
  expect(
    notificationFromEvent("event:no_match", { eventWeekId: M }, A, "/matches")
      .path,
  ).toBe("/weekly-event");
});
test("activity store deduplicates, bounds, expires and removes without read timestamp writes", () => {
  let now = 0;
  const store = new ActivityStore(() => now);
  const target = notificationTarget(
    new URLSearchParams({ type: "message", matchId: M }),
  );
  store.add({ ...target, label: "New Dating message" });
  store.add({ ...target, label: "New Dating message" });
  expect(store.snapshot()).toHaveLength(1);
  for (let i = 0; i < 10; i++) store.add({ ...target, key: "different-" + i });
  expect(store.snapshot()).toHaveLength(8);
  now = 3600001;
  store.prune();
  expect(store.snapshot()).toHaveLength(0);
  store.add({ ...target, label: "New Dating message" });
  store.removePath("/matches/" + M);
  expect(store.snapshot()).toHaveLength(0);
  store.add({ ...target, label: "New Dating message" });
  store.clear();
  expect(store.snapshot()).toHaveLength(0);
});
test("visibility suppresses transport ownership until visible and never revives released owners", () => {
  const e = new SocketEligibility(),
    one = e.enter(),
    two = e.enter();
  e.setVisible(false);
  expect(e.allowed()).toBe(false);
  one();
  e.setVisible(true);
  expect(e.allowed()).toBe(true);
  e.setVisible(false);
  two();
  e.setVisible(true);
  expect(e.allowed()).toBe(false);
});

test("activity stores strip unexpected content and isolate subject/auth lifetimes", async () => {
  const { activityStore, clearActivityData } = await import("../lib/activity");
  const one = activityStore(A, 50),
    hint = {
      ...notificationTarget(
        new URLSearchParams({ type: "message", matchId: M }),
      ),
      label: "New Dating message",
      content: "private content",
      handle: "private handle",
    };
  one.add(hint);
  expect(JSON.stringify(one.snapshot())).not.toContain("private");
  const two = activityStore(B, 50);
  expect(two.snapshot()).toHaveLength(0);
  expect(one.snapshot()).toHaveLength(0);
  two.add(hint);
  const next = activityStore(B, 51);
  expect(next.snapshot()).toHaveLength(0);
  expect(two.snapshot()).toHaveLength(0);
  clearActivityData();
});

test("request notifications accept the server request ID, and bounded recovery flags are never login callbacks", () => {
  const query = new URLSearchParams({
    type: "friend_request",
    friendMatchId: M,
  });
  expect(notificationTarget(query)?.path).toBe("/friends");
  const retry = new URLSearchParams({
    type: "message",
    matchId: M,
    __cm_retry: "1",
  });
  expect(notificationTarget(retry, true)?.path).toBe("/matches/" + M);
  expect(notificationEntry("/notifications/open?" + retry)).toBeNull();
  retry.append("__cm_retry", "1");
  expect(notificationTarget(retry, true)).toBeNull();
});

test("a late resource denial cannot globally revoke a newer verified account snapshot", async () => {
  const { sessionJson } = await import("../lib/authLifecycle");
  const beforeFetch = globalThis.fetch,
    beforeWindow = globalThis.window;
  let finish,
    revoked = 0;
  const pending = new Promise((resolve) => (finish = resolve));
  globalThis.window = {
    dispatchEvent: (event) => {
      if (event.type === "cm-account-unavailable") revoked++;
    },
  };
  globalThis.fetch = async (url) =>
    String(url).includes("friend-matches")
      ? pending
      : Response.json({ success: true, data: { id: A, status: "active" } });
  try {
    const old = sessionJson("/api/cm/friend-matches");
    await sessionJson("/api/cm/users/me");
    finish(
      Response.json(
        { success: false, error: "Your account is unavailable." },
        { status: 403 },
      ),
    );
    await old;
    expect(revoked).toBe(0);
  } finally {
    globalThis.fetch = beforeFetch;
    if (beforeWindow === undefined) delete globalThis.window;
    else globalThis.window = beforeWindow;
  }
});
