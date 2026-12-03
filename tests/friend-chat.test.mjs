import { expect, test } from "bun:test";
import { ChatController, mergeMessages } from "../lib/chatRecovery";
import { FriendSocketAdapter, retainFriendRoom } from "../lib/friendSocket";
import { normalizeFriendPage, validFriendPitch } from "../lib/friendChatApi";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  F = "11111111-1111-4111-8111-111111111111",
  N = "22222222-2222-4222-8222-222222222222";
class Socket {
  connected = true;
  handlers = new Map();
  sent = [];
  on(e, fn) {
    const set = this.handlers.get(e) ?? new Set();
    set.add(fn);
    this.handlers.set(e, set);
  }
  off(e, fn) {
    this.handlers.get(e)?.delete(fn);
  }
  emit(e, p) {
    this.sent.push({ e, p });
  }
  receive(e, p) {
    for (const fn of this.handlers.get(e) ?? []) fn(p);
  }
}
const row = (extra = {}) => ({
  id: N,
  friendMatchId: F,
  senderUserId: B,
  content: "hello",
  createdAt: "2026-12-02T00:00:00.000Z",
  clientMessageId: N,
  ...extra,
});
function fixture() {
  const socket = new Socket(),
    adapter = new FriendSocketAdapter(socket, F, A),
    owner = new ChatController(
      F,
      A,
      { messages: [], nextCursor: null },
      { fetchPage: async () => ({ messages: [], nextCursor: null }) },
    );
  const stop = owner.start(adapter, () => true);
  socket.receive("friend_room:joined", { friendMatchId: F });
  return {
    socket,
    adapter,
    owner,
    stop: () => {
      stop();
      adapter.dispose();
    },
  };
}
test("Friends JSON page normalization rejects foreign IDs and preserves canonical client identity", () => {
  const page = normalizeFriendPage(
    { messages: [row()], nextCursor: "opaque+/=" },
    F,
  );
  expect(page.messages[0]).toMatchObject({ matchId: F, clientMessageId: N });
  expect(page.nextCursor).toBe("opaque+/=");
  for (const value of [
    { messages: [row({ friendMatchId: N })] },
    { messages: [row({ senderUserId: null })] },
    { messages: [row({ createdAt: "bad" })] },
    { messages: [], hasMore: "yes" },
    { messages: [], nextCursor: 4 },
  ])
    expect(() => normalizeFriendPage(value, F)).toThrow();
  expect(validFriendPitch(null, F)).toBe(true);
  expect(
    validFriendPitch(
      {
        displayHandle: null,
        card: { pitch: "other" },
        ownCard: null,
        openingMessage: row(),
      },
      F,
    ),
  ).toBe(true);
  expect(
    validFriendPitch(
      {
        displayHandle: null,
        card: { pitch: "other" },
        ownCard: null,
        openingMessage: row({ friendMatchId: N }),
      },
      F,
    ),
  ).toBe(false);
});
test("Friends adapter uses only Friends payloads; self typing, foreign events and unscoped errors stay isolated", () => {
  const f = fixture();
  expect(f.socket.sent[0]).toEqual({
    e: "friend_room:join",
    p: { friendMatchId: F },
  });
  f.socket.receive("friend_typing:start", { friendMatchId: F, userId: A });
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.socket.receive("friend_typing:start", { friendMatchId: N, userId: B });
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.socket.receive("friend_typing:start", { friendMatchId: F, userId: B });
  expect(f.owner.snapshot().otherTyping).toBe(true);
  f.socket.receive("room:error", { matchId: F, message: "Dating error" });
  f.socket.receive("friend_room:error", { message: "unscoped" });
  expect(f.owner.snapshot().canSend).toBe(true);
  f.owner.send("one");
  expect(f.socket.sent.find((x) => x.e === "friend_message").p).toMatchObject({
    friendMatchId: F,
    content: "one",
  });
  expect(
    f.socket.sent.some((x) => x.e === "message" || x.e === "room:join"),
  ).toBe(false);
  f.stop();
  expect(f.socket.sent.at(-1)).toEqual({
    e: "friend_room:leave",
    p: { friendMatchId: F },
  });
});
test("own echo confirms one local send before a delayed ack and preserves server time", () => {
  const f = fixture();
  f.owner.send("same");
  const local = f.owner.snapshot().messages[0];
  f.socket.receive(
    "friend_message:new",
    row({
      senderUserId: A,
      content: "same",
      clientMessageId: local.clientMessageId,
    }),
  );
  expect(f.owner.snapshot().messages).toHaveLength(1);
  expect(f.owner.snapshot().messages[0].status).toBe("sent");
  expect(f.owner.snapshot().messages[0].createdAt).toBe(row().createdAt);
  f.stop();
});
test("HTTP reconciliation requires matching sender/client identity; identical text remains a separate send", () => {
  const local = {
    id: "local",
    matchId: F,
    senderUserId: A,
    content: "same",
    createdAt: "2026-12-02T01:00:00Z",
    clientMessageId: N,
    status: "unconfirmed",
  };
  const canonical = { ...local, id: F, createdAt: "2026-12-02T00:00:00Z" };
  expect(mergeMessages([local], [canonical])).toHaveLength(1);
  expect(
    mergeMessages([local], [{ ...canonical, clientMessageId: undefined }]),
  ).toHaveLength(2);
  expect(
    mergeMessages([local], [{ ...canonical, senderUserId: B }]),
  ).toHaveLength(2);
});
test("Friends ack carries canonical time even before broadcast, and inactive lifecycle stops sends", () => {
  const f = fixture();
  f.owner.send("hello");
  const id = f.owner.snapshot().messages[0].clientMessageId;
  f.socket.receive("friend_message:sent", {
    clientMessageId: id,
    messageId: N,
    createdAt: row().createdAt,
  });
  expect(f.owner.snapshot().messages[0].createdAt).toBe(row().createdAt);
  f.socket.receive("friend_match:updated", {
    friendMatchId: N,
    status: "ended",
  });
  expect(f.owner.snapshot().ended).toBe(false);
  f.socket.receive("friend_match:updated", {
    friendMatchId: F,
    status: "blocked",
  });
  expect(f.owner.snapshot().ended).toBe(true);
  expect(f.owner.send("cannot send")).toBe(false);
  f.stop();
});
test("shared accepted room leases cannot leave a room still owned by another view", () => {
  const socket = new Socket(),
    a = retainFriendRoom(socket, F),
    b = retainFriendRoom(socket, F);
  a.join();
  b.join();
  a.release();
  expect(socket.sent.some((x) => x.e === "friend_room:leave")).toBe(false);
  b.release();
  b.release();
  expect(socket.sent.filter((x) => x.e === "friend_room:leave")).toHaveLength(
    1,
  );
});

test("Friends disconnect never replays a send, and explicit retry retains its identity", () => {
  const f = fixture();
  f.owner.send("kept");
  const first = f.socket.sent.find((x) => x.e === "friend_message").p;
  f.socket.connected = false;
  f.socket.receive("disconnect");
  expect(f.owner.snapshot().messages[0].status).toBe("unconfirmed");
  expect(f.owner.send("offline")).toBe(false);
  f.socket.connected = true;
  f.socket.receive("connect");
  f.socket.receive("friend_room:joined", { friendMatchId: F });
  expect(f.socket.sent.filter((x) => x.e === "friend_message")).toHaveLength(1);
  f.owner.retry(first.clientMessageId);
  expect(f.socket.sent.filter((x) => x.e === "friend_message")[1].p).toEqual(
    first,
  );
  f.stop();
});
test("HTTP access errors are reported only for the active controller lifetime", async () => {
  let reject;
  const gate = new Promise((_, r) => (reject = r)),
    socket = new Socket(),
    adapter = new FriendSocketAdapter(socket, F, A);
  let errors = 0;
  const owner = new ChatController(
    F,
    A,
    { messages: [], nextCursor: null },
    { fetchPage: () => gate, onReadError: () => errors++ },
  );
  const stop = owner.start(adapter, () => true);
  const pending = owner.sync();
  stop();
  adapter.dispose();
  reject(Object.assign(Error("forbidden"), { status: 403 }));
  await pending;
  expect(errors).toBe(0);
  const next = new ChatController(
    F,
    A,
    { messages: [], nextCursor: null },
    {
      fetchPage: async () => {
        throw Object.assign(Error("forbidden"), { status: 403 });
      },
      onReadError: () => errors++,
    },
  );
  const port = new FriendSocketAdapter(socket, F, A),
    end = next.start(port, () => true);
  await next.sync();
  expect(errors).toBe(1);
  end();
  port.dispose();
});
test("only scoped terminal Friends room errors end the current accepted thread", () => {
  const f = fixture();
  f.socket.receive("friend_room:error", {
    friendMatchId: N,
    code: "FRIEND_MATCH_NOT_ACTIVE",
  });
  expect(f.owner.snapshot().ended).toBe(false);
  f.socket.receive("friend_room:error", {
    friendMatchId: F,
    code: "FRIEND_MATCH_NOT_ACTIVE",
  });
  expect(f.owner.snapshot().ended).toBe(true);
  expect(f.owner.snapshot().canSend).toBe(false);
  f.stop();
});

test("malformed Friends typing, errors and acknowledgments cannot alter local send state", () => {
  const f = fixture();
  f.socket.receive("friend_typing:start", {
    friendMatchId: F,
    userId: { bad: true },
  });
  expect(f.owner.snapshot().otherTyping).toBe(false);
  f.owner.send("validate ack");
  const id = f.owner.snapshot().messages[0].clientMessageId;
  f.socket.receive("friend_message:sent", {
    clientMessageId: id,
    messageId: "bad-id",
  });
  expect(f.owner.snapshot().messages[0].status).toBe("sending");
  f.socket.receive("friend_message:sent", {
    clientMessageId: id,
    messageId: N,
    createdAt: "invalid",
  });
  expect(f.owner.snapshot().messages[0].status).toBe("sending");
  f.socket.receive("friend_message:error", {
    clientMessageId: id,
    code: "INVALID_PAYLOAD",
    message: { bad: true },
  });
  expect(f.owner.snapshot().messages[0].status).toBe("sending");
  f.stop();
});
