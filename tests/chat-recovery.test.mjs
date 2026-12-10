import { expect, test } from "bun:test";
import { ChatController, mergeMessages } from "../lib/chatRecovery";
const message = (id, second = 0, extra = {}) => ({
  id,
  matchId: "match",
  senderUserId: "other",
  content: id,
  createdAt: new Date(1700000000000 + second * 1000).toISOString(),
  ...extra,
});
class Socket {
  connected = true;
  listeners = new Map();
  sent = [];
  on(event, fn) {
    const set = this.listeners.get(event) ?? new Set();
    set.add(fn);
    this.listeners.set(event, set);
  }
  off(event, fn) {
    this.listeners.get(event)?.delete(fn);
  }
  emit(event, payload) {
    this.sent.push({ event, payload });
  }
  receive(event, payload) {
    for (const fn of this.listeners.get(event) ?? []) fn(payload);
  }
}
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
function fixture(
  initial = [],
  fetchPage = async () => ({ messages: [], nextCursor: null }),
  cursor = null,
) {
  const socket = new Socket(),
    timers = new Map();
  let n = 0;
  const owner = new ChatController(
    "match",
    "me",
    { messages: initial, nextCursor: cursor },
    {
      fetchPage,
      schedule: (fn) => {
        timers.set(++n, fn);
        return n;
      },
      cancel: (id) => timers.delete(id),
    },
  );
  const dispose = owner.start(socket, () => true);
  return {
    owner,
    socket,
    dispose,
    timers,
    join: () => socket.receive("room:joined", { matchId: "match" }),
  };
}
test("empty threads catch up on an already connected socket and join errors stay scoped", async () => {
  let calls = 0;
  const f = fixture([], async () => {
    calls++;
    return { messages: [message("first")], nextCursor: null };
  });
  expect(f.socket.sent[0]).toEqual({
    event: "room:join",
    payload: { matchId: "match" },
  });
  expect(f.owner.snapshot().canSend).toBe(false);
  const connecting = f.owner.snapshot().connectionError;
  f.socket.receive("room:error", { matchId: "elsewhere", message: "No" });
  expect(f.owner.snapshot().connectionError).toBe(connecting);
  f.join();
  await f.owner.sync();
  expect(calls).toBeGreaterThan(0);
  expect(f.owner.snapshot().messages.map((m) => m.id)).toEqual(["first"]);
  expect(f.owner.snapshot().canSend).toBe(true);
  f.dispose();
});
test("disconnect and automatic rejoin keep the chat banner hidden", () => {
  const f = fixture([]);
  f.join();
  f.socket.receive("disconnect");
  expect(f.owner.snapshot().connectionError).toBeNull();
  expect(f.owner.snapshot().canSend).toBe(false);
  f.socket.receive("connect");
  expect(f.owner.snapshot().connectionError).toBeNull();
  f.join();
  expect(f.owner.snapshot().canSend).toBe(true);
  f.dispose();
});
test("a correlated echo replaces only its optimistic send before the acknowledgement", async () => {
  const f = fixture([]);
  f.join();
  await f.owner.sync();
  f.owner.send("same");
  f.owner.send("same");
  const [, second] = f.owner.snapshot().messages;
  f.socket.receive("message:new", message("persisted", 1, {
    senderUserId: "me", content: "same", clientMessageId: second.clientMessageId,
  }));
  expect(f.owner.snapshot().messages).toHaveLength(2);
  expect(f.owner.snapshot().messages.filter(m => m.status === "sending")).toHaveLength(1);
  f.socket.receive("message:sent", { clientMessageId: second.clientMessageId, messageId: "persisted" });
  expect(f.owner.snapshot().messages).toHaveLength(2);
  f.dispose();
});
test("identical text from another device becomes visible alongside the acknowledged local send", async () => {
  const f = fixture([]);
  f.join();
  await f.owner.sync();
  f.owner.send("same");
  const local = f.owner.snapshot().messages[0];
  f.socket.receive("message:new", message("other-device", 1, {senderUserId: "me", content: "same"}));
  f.socket.receive("message:sent", {clientMessageId: local.clientMessageId, messageId: "local-saved"});
  expect(f.owner.snapshot().messages.map(m => m.id).sort()).toEqual(["local-saved", "other-device"]);
  f.dispose();
});
test("canonical IDs order/dedupe history without reconciling identical unacknowledged text", async () => {
  const f = fixture([message("base")]);
  f.join();
  await f.owner.sync();
  expect(f.owner.send("same")).toBe(true);
  const local = f.owner.snapshot().messages.find((m) => m.clientMessageId);
  f.socket.receive(
    "message:new",
    message("persisted", 1, { senderUserId: "me", content: "same" }),
  );
  expect(f.owner.snapshot().messages).toHaveLength(2);
  f.socket.receive("message:sent", {
    clientMessageId: local.clientMessageId,
    messageId: "persisted",
  });
  expect(f.owner.snapshot().messages).toHaveLength(2);
  expect(f.owner.snapshot().messages.every((m) => m.status === "sent")).toBe(
    true,
  );
  f.socket.receive(
    "message:new",
    message("persisted", 1, { senderUserId: "me", content: "same" }),
  );
  expect(f.owner.snapshot().messages).toHaveLength(2);
  expect(
    mergeMessages(
      [],
      [message("z", 2), message("b", 1), message("a", 1), message("z", 2)],
    ).map((m) => m.id),
  ).toEqual(["a", "b", "z"]);
  f.dispose();
});
test("unconfirmed sends time out, retry explicitly with the same identity and never queue offline", async () => {
  const f = fixture();
  f.join();
  await f.owner.sync();
  f.owner.send("hello");
  const send = f.socket.sent.find((x) => x.event === "message");
  for (const fn of [...f.timers.values()]) fn();
  expect(f.owner.snapshot().messages[0].status).toBe("unconfirmed");
  f.owner.retry(send.payload.clientMessageId);
  expect(
    f.socket.sent
      .filter((x) => x.event === "message")
      .map((x) => x.payload.clientMessageId),
  ).toEqual([send.payload.clientMessageId, send.payload.clientMessageId]);
  f.socket.connected = false;
  f.socket.receive("disconnect");
  expect(f.owner.send("offline")).toBe(false);
  expect(f.socket.sent.filter((x) => x.event === "message")).toHaveLength(2);
  f.dispose();
});
test("catch-up uses the confirmed baseline despite newer live arrivals and queues one follow-up", async () => {
  const gate = deferred(),
    seen = [];
  let count = 0;
  const f = fixture([message("base")], async (opts) => {
    seen.push(opts);
    return ++count === 1 ? gate.promise : { messages: [], hasMore: false };
  });
  f.join();
  const pending = f.owner.sync();
  f.socket.receive("message:new", message("later", 3));
  f.owner.sync();
  expect(count).toBe(1);
  gate.resolve({ messages: [message("missed", 1)], hasMore: false });
  await pending;
  expect(seen[0].since).toBe(`base|${message("base").createdAt}`);
  expect(seen[1].since).toBe(`missed|${message("missed", 1).createdAt}`);
  expect(f.owner.snapshot().messages.map((m) => m.id)).toEqual([
    "base",
    "missed",
    "later",
  ]);
  f.dispose();
});
test("truncated gap resets history cursor, retains local/live arrivals and rejects an obsolete older page", async () => {
  const older = deferred(),
    fresh = deferred(),
    delta = deferred();
  const f = fixture(
    [message("base")],
    (opts) =>
      opts.cursor ? older.promise : opts.since ? delta.promise : fresh.promise,
    "old-cursor",
  );
  const old = f.owner.older();
  f.join();
  const syncing = f.owner.sync();
  delta.resolve({ messages: [message("partial", 1)], hasMore: true });
  await Promise.resolve();
  await Promise.resolve();
  f.owner.send("local");
  f.socket.receive("message:new", message("live", 9));
  fresh.resolve({
    messages: [message("fresh", 8)],
    nextCursor: "fresh-cursor",
  });
  await syncing;
  older.resolve({ messages: [message("obsolete", -1)], nextCursor: null });
  await old;
  expect(
    f.owner
      .snapshot()
      .messages.some(
        (m) => m.id === "obsolete" || m.id === "base" || m.id === "partial",
      ),
  ).toBe(false);
  expect(f.owner.snapshot().messages.some((m) => m.content === "local")).toBe(
    true,
  );
  expect(f.owner.snapshot().messages.some((m) => m.id === "live")).toBe(true);
  expect(f.owner.snapshot().nextCursor).toBe("fresh-cursor");
  f.dispose();
});
test("failures preserve messages/cursor and disposed HTTP/timers cannot update a restarted lifetime", async () => {
  const gate = deferred();
  const f = fixture([message("base")], () => gate.promise, "cursor");
  const old = f.owner.older();
  f.dispose();
  const stopRestarted = f.owner.start(f.socket, () => true);
  gate.resolve({ messages: [message("stale")], nextCursor: null });
  await old;
  expect(f.owner.snapshot().messages.map((m) => m.id)).toEqual(["base"]);
  expect(f.owner.snapshot().nextCursor).toBe("cursor");
  expect(f.owner.snapshot().loadingOlder).toBe(false);
  const bad = fixture(
    [message("base")],
    async () => {
      throw Error("outage");
    },
    "cursor",
  );
  await bad.owner.older();
  expect(bad.owner.snapshot().historyError).toContain("outage");
  expect(bad.owner.snapshot().nextCursor).toBe("cursor");
  bad.dispose();
  stopRestarted();
});
test("typing and send errors are scoped, bounded and cleared on disconnect", async () => {
  const f = fixture();
  f.join();
  await f.owner.sync();
  f.socket.receive("typing:start", { matchId: "elsewhere", userId: "other" });
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.socket.receive("typing:start", { matchId: "match", userId: "me" });
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.socket.receive("typing:start", { matchId: "match", userId: "other" });
  expect(f.owner.snapshot().otherTyping).toBe(true);
  for (const fn of [...f.timers.values()]) fn();
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.owner.send("hello");
  f.socket.receive("message:error", { message: "unscoped" });
  expect(f.owner.snapshot().messages[0].status).toBe("sending");
  f.socket.connected = false;
  f.socket.receive("disconnect");
  expect(f.owner.snapshot().messages[0].status).toBe("unconfirmed");
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.dispose();
});
test("ack-before-broadcast retains canonical server time and identical sends need their own acknowledgments", async () => {
  const f = fixture();
  f.join();
  await f.owner.sync();
  f.owner.send("same");
  f.owner.send("same");
  const locals = f.owner.snapshot().messages;
  f.socket.receive("message:sent", {
    clientMessageId: locals[1].clientMessageId,
    messageId: "server-b",
  });
  f.socket.receive(
    "message:new",
    message("server-b", 2, { senderUserId: "me", content: "same" }),
  );
  expect(f.owner.snapshot().messages).toHaveLength(2);
  expect(
    f.owner
      .snapshot()
      .messages.find((m) => m.clientMessageId === locals[0].clientMessageId)
      .status,
  ).toBe("sending");
  expect(
    f.owner.snapshot().messages.find((m) => m.id === "server-b").createdAt,
  ).toBe(message("server-b", 2).createdAt);
  f.socket.receive("message:error", {
    clientMessageId: locals[1].clientMessageId,
    message: "late error",
  });
  expect(
    f.owner.snapshot().messages.find((m) => m.id === "server-b").status,
  ).toBe("sent");
  f.dispose();
});
test("failed catch-up retains its baseline and invalid/foreign messages cannot enter history", async () => {
  let fail = true,
    seen = [];
  const f = fixture([message("base")], async (opts) => {
    seen.push(opts);
    if (fail) throw Error("offline");
    return {
      messages: [message("foreign", 1, { matchId: "other" })],
      hasMore: false,
    };
  });
  f.join();
  await f.owner.sync();
  expect(f.owner.snapshot().syncError).toContain("offline");
  fail = false;
  await f.owner.sync();
  expect(f.owner.snapshot().syncError).toContain("verify");
  expect(f.owner.snapshot().messages.map((m) => m.id)).toEqual(["base"]);
  expect(
    seen.every((opts) => opts.since === `base|${message("base").createdAt}`),
  ).toBe(true);
  f.dispose();
});
test("auth invalidation prevents delayed HTTP, socket callbacks, timers and further sends", async () => {
  const gate = deferred(),
    f = fixture([message("base")], () => gate.promise);
  f.dispose();
  let current = true;
  const cleanup = f.owner.start(f.socket, () => current);
  f.join();
  const pending = f.owner.sync();
  current = false;
  f.socket.receive("message:new", message("foreign", 1));
  f.socket.receive("room:joined", { matchId: "match" });
  gate.resolve({ messages: [message("late", 1)], hasMore: false });
  await pending;
  expect(f.owner.send("never")).toBe(false);
  expect(f.owner.snapshot().messages.map((m) => m.id)).toEqual(["base"]);
  cleanup();
});
test("default browser timers are invoked without rebinding their native receiver", () => {
  const set = globalThis.setTimeout,
    clear = globalThis.clearTimeout;
  let n = 0;
  globalThis.setTimeout = function () {
    if (this !== undefined && this !== globalThis)
      throw Error("Illegal invocation");
    return ++n;
  };
  globalThis.clearTimeout = function () {
    if (this !== undefined && this !== globalThis)
      throw Error("Illegal invocation");
  };
  try {
    const owner = new ChatController(
      "match",
      "me",
      { messages: [], nextCursor: null },
      { fetchPage: async () => ({ messages: [] }) },
    );
    const socket = new Socket();
    const cleanup = owner.start(socket, () => true);
    expect(socket.sent[0].event).toBe("room:join");
    cleanup();
  } finally {
    globalThis.setTimeout = set;
    globalThis.clearTimeout = clear;
  }
});
test("a scoped shared error cannot disable an already joined chat", async () => {
  const f = fixture();
  f.join();
  await f.owner.sync();
  f.socket.receive("room:error", {
    matchId: "match",
    code: "INVALID_REASON",
    message: "An action failed",
  });
  expect(f.owner.snapshot().canSend).toBe(true);
  expect(f.owner.snapshot().ended).toBe(false);
  f.dispose();
});
test("a scoped inactive-match send rejection prevents further sends", async () => {
  const f = fixture();
  f.join();
  await f.owner.sync();
  f.owner.send("first");
  const id = f.owner.snapshot().messages[0].clientMessageId;
  f.socket.receive("message:error", {
    clientMessageId: id,
    code: "MATCH_NOT_ACTIVE",
    message: "This match is no longer active",
  });
  expect(f.owner.snapshot().ended).toBe(true);
  expect(f.owner.send("another")).toBe(false);
  f.dispose();
});
test("an ended thread drops unavailable history controls and ignores a late catch-up failure", async () => {
  const gate = deferred(),
    f = fixture([message("base")], () => gate.promise, "cursor");
  f.join();
  const pending = f.owner.sync();
  f.socket.receive("match:ended", { matchId: "match" });
  gate.reject(Error("Match no longer active"));
  await pending;
  expect(f.owner.snapshot().nextCursor).toBeNull();
  expect(f.owner.snapshot().syncError).toBeNull();
  expect(f.owner.snapshot().messages.map((m) => m.id)).toEqual(["base"]);
  f.dispose();
});
test("a truncated-window reset drops old acknowledged locals while retaining acknowledgments received during its fresh read", async () => {
  let truncated = false;
  const fresh = deferred();
  const f = fixture([message("base")], (opts) =>
    opts.since
      ? Promise.resolve({ messages: [], hasMore: truncated })
      : fresh.promise,
  );
  f.join();
  await f.owner.sync();
  f.owner.send("older acknowledged");
  const old = f.owner.snapshot().messages.find((m) => m.clientMessageId);
  f.socket.receive(
    "message:new",
    message("old-canonical", 1, { senderUserId: "me", content: old.content }),
  );
  f.socket.receive("message:sent", {
    clientMessageId: old.clientMessageId,
    messageId: "old-canonical",
  });
  truncated = true;
  const pending = f.owner.sync();
  await Promise.resolve();
  await Promise.resolve();
  f.owner.send("during fresh");
  const local = f.owner
    .snapshot()
    .messages.find((m) => m.content === "during fresh");
  f.socket.receive("message:sent", {
    clientMessageId: local.clientMessageId,
    messageId: "new-ack",
  });
  fresh.resolve({
    messages: [message("new-window", 20)],
    nextCursor: "new-cursor",
  });
  await pending;
  expect(
    f.owner.snapshot().messages.some((m) => m.id === "old-canonical"),
  ).toBe(false);
  expect(
    f.owner
      .snapshot()
      .messages.some((m) => m.id === "new-ack" && m.status === "sent"),
  ).toBe(true);
  f.dispose();
});

test("submit while reconnecting sends once after this room joins", async () => {
  const f = fixture();
  f.socket.connected = false;
  f.socket.receive("disconnect");
  let reconnects = 0;
  const pending = f.owner.sendWhenReady("hello", () => reconnects++);
  expect(reconnects).toBe(1);
  f.socket.connected = true;
  f.socket.receive("connect");
  f.socket.receive("room:joined", { matchId: "other" });
  expect(f.socket.sent.filter(p => p.event === "message")).toHaveLength(0);
  f.join();
  f.join();
  expect(await pending).toBe(true);
  expect(f.socket.sent.filter(p => p.event === "message")).toHaveLength(1);
  f.dispose();
});

test("a timed-out submit cannot send on a later room join", async () => {
  const f = fixture();
  const pending = f.owner.sendWhenReady("hello", () => {});
  for (const timer of [...f.timers.values()]) timer();
  f.join();
  expect(await pending).toBe(false);
  expect(f.socket.sent.filter(p => p.event === "message")).toHaveLength(0);
  f.dispose();
});

test("dating history arriving before the send acknowledgement keeps one bubble per send", async () => {
  const own = { senderUserId: "me", content: "dada" };
  const previous = message("earlier", 0, own);
  const saved = message("saved", 1, own);
  let page = [];
  const f = fixture([previous], async () => ({ messages: page }));
  try {
    f.join();
    await f.owner.sync();
    f.owner.send("dada");
    const pending = f.owner.snapshot().messages.find(m => m.status === "sending");
    page = [saved];
    await f.owner.sync();
    expect(f.owner.snapshot().messages.map(m => m.id)).toEqual([previous.id, pending.id]);
    f.socket.receive("message:new", saved);
    expect(f.owner.snapshot().messages).toHaveLength(2);
    f.socket.receive("message:sent", { clientMessageId: pending.clientMessageId, messageId: saved.id });
    expect(f.owner.snapshot().messages.map(m => m.id)).toEqual([previous.id, saved.id]);
  } finally {
    f.dispose();
  }
});
