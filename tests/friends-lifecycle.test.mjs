import { expect, test } from "bun:test";
import {
  validFriendsList,
  friendBody,
  validFriendAck,
  requestExpired,
} from "../lib/friendsContracts";
import { FriendsBoardOwner } from "../lib/friendsBoard";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  R = "11111111-1111-4111-8111-111111111111";
const createdAt = new Date().toISOString(),
  card = {
    pitch: "A pitch",
    questions: [
      { questionKey: "one", questionText: "Question?", answerText: "Answer" },
    ],
  };
const request = {
  id: R,
  senderId: B,
  createdAt,
  messageText: "An opening line",
  sender: { displayHandle: "Blue Kite", card },
};
const list = () => ({
  matches: [],
  pendingRequests: [request],
  ownPitch: card,
});
const accepted = () => ({
  id: R,
  status: "accepted",
  createdAt,
  lastMessageAt: null,
  latestMessage: null,
  openingMessage: null,
  otherParticipant: null,
});
const ack = (status) => ({ id: R, status, senderId: B, recipientId: A });
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
function fixture(deps = {}) {
  let clock = Date.now(),
    n = 0;
  const timers = new Map();
  const owner = new FriendsBoardOwner(A, {
    read: async () => list(),
    write: async () => ({ friendMatch: ack("accepted") }),
    now: () => clock,
    schedule: (fn, delay) => {
      timers.set(++n, { fn, delay });
      return n;
    },
    cancel: (id) => timers.delete(id),
    ...deps,
  });
  const stop = owner.start(() => true);
  return {
    owner,
    stop,
    timers,
    advance: (ms) => {
      clock += ms;
    },
  };
}
test("Friends DTO validation permits missing participant cards but rejects duplicates, unsafe shapes and wrong inbox direction", () => {
  expect(validFriendsList(list(), A)).toBe(true);
  expect(
    validFriendsList(
      { matches: [accepted()], pendingRequests: [], ownPitch: null },
      A,
    ),
  ).toBe(true);
  for (const value of [
    { ...list(), pendingRequests: [request, request] },
    { ...list(), matches: [accepted()] },
    { ...list(), pendingRequests: [{ ...request, senderId: A }] },
    { ...list(), pendingRequests: [{ ...request, createdAt: "invalid" }] },
    { ...list(), ownPitch: { pitch: 42 } },
  ])
    expect(validFriendsList(value, A)).toBe(false);
});
test("exact lifecycle bodies and acknowledgments never infer report success or a different resource", () => {
  expect(friendBody("accept")).toEqual({});
  expect(friendBody("unmatch")).toEqual({});
  expect(friendBody("report", "other", "  details  ")).toEqual({
    reason: "other",
    details: "details",
  });
  expect(friendBody("report", "spam", "ignored")).toEqual({ reason: "spam" });
  expect(() => friendBody("report", "bad")).toThrow();
  expect(() => friendBody("cancel")).toThrow();
  expect(validFriendAck("accept", R, A, { friendMatch: ack("accepted") })).toBe(
    true,
  );
  expect(validFriendAck("reject", R, A, ack("rejected"))).toBe(true);
  expect(
    validFriendAck("report", R, A, {
      friendMatchId: R,
      friendMatch: ack("blocked"),
    }),
  ).toBe(false);
  expect(
    validFriendAck("block", R, A, {
      friendMatchId: R,
      friendMatch: ack("blocked"),
    }),
  ).toBe(true);
  expect(validFriendAck("accept", R, B, { friendMatch: ack("accepted") })).toBe(
    false,
  );
  expect(validFriendAck("reject", R, A, { ...ack("rejected"), id: B })).toBe(
    false,
  );
});
test("same-frame duplicate action is single-flight and an acknowledged accept survives readback failure", async () => {
  const gate = deferred();
  let writes = 0,
    fail = false;
  const f = fixture({
    read: async () => {
      if (fail) throw Error("readback failed");
      return list();
    },
    write: async () => {
      writes++;
      await gate.promise;
      return { friendMatch: ack("accepted") };
    },
  });
  await f.owner.refresh();
  const first = f.owner.act(R, "accept");
  await f.owner.act(R, "accept");
  expect(writes).toBe(1);
  fail = true;
  gate.resolve();
  await first;
  expect(f.owner.snapshot().action.kind).toBe("saved");
  expect(f.owner.snapshot().error).toContain("readback");
  expect(f.owner.snapshot().data.pendingRequests).toHaveLength(0);
  f.stop();
});
test("stale read cannot resurrect a request after a confirmed write; refresh queues a current read", async () => {
  const old = deferred();
  let reads = 0;
  const f = fixture({
    read: async () =>
      ++reads === 1
        ? list()
        : reads === 2
          ? old.promise
          : { matches: [accepted()], pendingRequests: [], ownPitch: card },
  });
  await f.owner.refresh();
  const pending = f.owner.refresh();
  const action = f.owner.act(R, "accept");
  old.resolve(list());
  await pending;
  await action;
  expect(f.owner.snapshot().data.pendingRequests).toHaveLength(0);
  expect(f.owner.snapshot().data.matches[0].id).toBe(R);
  f.stop();
});
test("lost response stays unconfirmed and requires an explicit refresh before deliberate retry", async () => {
  let calls = 0,
    live = list();
  const f = fixture({
    read: async () => live,
    write: async () => {
      calls++;
      throw Object.assign(Error("lost"), { uncertain: true });
    },
  });
  await f.owner.refresh();
  await f.owner.act(R, "accept");
  expect(f.owner.snapshot().action.kind).toBe("uncertain");
  await f.owner.act(R, "accept");
  expect(calls).toBe(1);
  await f.owner.refresh();
  expect(f.owner.snapshot().retryAllowed).toBe(true);
  live = { matches: [accepted()], pendingRequests: [], ownPitch: card };
  await f.owner.refresh();
  expect(f.owner.snapshot().retryAllowed).toBe(false);
  expect(f.owner.snapshot().action.kind).not.toBe("saved");
  expect(calls).toBe(1);
  f.stop();
});
test("expired requests cannot be acted upon, and disposed async work cannot update a new lifetime", async () => {
  expect(
    requestExpired(request, Date.parse(createdAt) + 48 * 3600000 + 1),
  ).toBe(true);
  const gate = deferred(),
    f = fixture({ write: () => gate.promise });
  await f.owner.refresh();
  f.advance(48 * 3600000 + 1);
  await f.owner.act(R, "accept");
  expect(f.owner.snapshot().action.kind).not.toBe("pending");
  f.stop();
  const next = fixture({ read: () => gate.promise });
  const pending = next.owner.refresh();
  next.stop();
  gate.resolve(list());
  await pending;
  expect(next.owner.snapshot().data).toBeNull();
});

test("background invalidation never unlocks uncertain retry and conflicts never become successful writes", async () => {
  let writes = 0,
    live = list();
  const f = fixture({
    read: async () => live,
    write: async () => {
      writes++;
      throw Object.assign(Error("conflict"), { status: 409 });
    },
  });
  await f.owner.refresh();
  await f.owner.act(R, "accept");
  expect(f.owner.snapshot().action.kind).toBe("failed");
  expect(writes).toBe(1);
  f.stop();
  const lost = fixture({
    write: async () => {
      throw Object.assign(Error("lost"), { uncertain: true });
    },
  });
  await lost.owner.refresh();
  await lost.owner.act(R, "accept");
  lost.owner.invalidate();
  await lost.owner.refresh(false);
  expect(lost.owner.snapshot().retryAllowed).toBe(false);
  await lost.owner.refresh();
  expect(lost.owner.snapshot().retryAllowed).toBe(true);
  await lost.owner.act(R, "reject");
  expect(lost.owner.snapshot().action.operation).toBe("accept");
  lost.stop();
});
test("restriction clears private state and a locally expired inbox schedules one authoritative reload", async () => {
  let reads = 0,
    restricted = false;
  const f = fixture({
    read: async () => {
      reads++;
      if (restricted)
        throw Object.assign(Error("unavailable"), { status: 403 });
      return list();
    },
  });
  await f.owner.refresh();
  expect(f.timers.size).toBe(1);
  const timer = [...f.timers.values()][0];
  f.advance(48 * 3600000 + 1);
  timer.fn();
  await f.owner.refresh(false);
  expect(f.owner.snapshot().data.pendingRequests).toHaveLength(0);
  expect(reads).toBeGreaterThan(1);
  restricted = true;
  await f.owner.refresh();
  expect(f.owner.snapshot().data).toBeNull();
  expect(f.owner.snapshot().restricted).toBe(true);
  f.stop();
});
test("late write acknowledgment cannot enter a changed account generation", async () => {
  let current = true;
  const gate = deferred(),
    f = fixture({ write: () => gate.promise });
  f.stop();
  const stop = f.owner.start(() => current);
  await f.owner.refresh();
  const write = f.owner.act(R, "accept");
  current = false;
  gate.resolve({ friendMatch: ack("accepted") });
  await write;
  expect(f.owner.snapshot().action.kind).not.toBe("saved");
  stop();
});

test("an obsolete read error cannot revoke a newer confirmed action snapshot", async () => {
  const old = deferred();
  let reads = 0,
    sawRestriction = false;
  const f = fixture({
    read: async () =>
      ++reads === 1
        ? list()
        : reads === 2
          ? old.promise
          : { matches: [accepted()], pendingRequests: [], ownPitch: card },
  });
  f.owner.subscribe(() => {
    sawRestriction ||= f.owner.snapshot().restricted;
  });
  await f.owner.refresh();
  const read = f.owner.refresh(),
    write = f.owner.act(R, "accept");
  old.reject(Object.assign(Error("obsolete forbidden"), { status: 403 }));
  await read;
  await write;
  expect(sawRestriction).toBe(false);
  expect(f.owner.snapshot().action.kind).toBe("saved");
  f.stop();
});
