import { afterEach, expect, test } from "bun:test";
import { authGeneration, beginAuthTransition, endAuthTransition } from "../lib/authLifecycle";
import { ChatController } from "../lib/chatRecovery";
import { FriendsBoardOwner } from "../lib/friendsBoard";
import { WeeklyEventOwner } from "../lib/weeklyEventOwner";
import {
  clearPageCaches,
  friendHistoryCache,
  friendsListCache,
  PageCache,
  rememberWeeklyStatus,
  weeklyStatusCache,
} from "../lib/pageCache";

const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const id = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const now = Date.now();
const empty = { matches: [], pendingRequests: [], ownPitch: null };
const request = {
  id, senderId: b, sender: null, messageText: "Hi",
  createdAt: new Date(now - 24 * 3600000).toISOString(),
};
const message = {
  matchId: id, id: b, senderUserId: a, content: "Earlier",
  createdAt: new Date(now).toISOString(),
};
afterEach(clearPageCaches);

test("page data expires at the earlier deadline and is isolated by account, generation, and item", () => {
  let time = 1000;
  const cache = new PageCache(2, () => time);
  cache.write(a, 1, "one", "first", time + 5000);
  cache.write(a, 1, "two", "second");
  expect(cache.read(b, 1, "second")).toBeUndefined();
  expect(cache.read(a, 2, "second")).toBeUndefined();
  expect(cache.read(a, 1, "first")).toBe("one");
  time += 5000;
  expect(cache.read(a, 1, "first")).toBeUndefined();
  cache.write(a, 1, "three", "third");
  cache.write(a, 1, "four", "fourth");
  expect(cache.read(a, 1, "second")).toBeUndefined();
  time += 30000;
  expect(cache.read(a, 1, "fourth")).toBeUndefined();
});

test("an ended or expired request cannot be revived by a delayed Friends read", async () => {
  const expired = { ...request, id: b, createdAt: new Date(now - 49 * 3600000).toISOString() };
  let finish;
  let remembered;
  const delayed = new Promise((resolve) => { finish = resolve; });
  let reads = 0;
  const owner = new FriendsBoardOwner(a, {
    read: () => ++reads === 1 ? delayed : Promise.resolve(empty),
    write: () => { throw Error("A cached request cannot be acted on"); },
    now: () => now,
    remember: (data) => { remembered = data; },
    forget: () => { remembered = undefined; },
  }, { ...empty, pendingRequests: [request, expired] });
  expect(owner.serverSnapshot().data).toBeNull();
  expect(owner.snapshot().data.pendingRequests).toEqual([request]);
  const stop = owner.start(() => true);
  await owner.act(id, "accept");
  const pending = owner.refresh(false);
  owner.remove(id);
  expect(owner.snapshot().data.pendingRequests).toEqual([]);
  finish({ ...empty, pendingRequests: [request] });
  await pending;
  expect(owner.snapshot().data.pendingRequests).toEqual([]);
  expect(remembered).toEqual(empty);
  stop();
});

test("an event view cannot reuse an accepting phase after its close deadline", () => {
  const week = {
    id, theme: "Fixture", opensAt: new Date(now - 2000).toISOString(),
    closesAt: new Date(now - 1000).toISOString(), revealAt: new Date(now + 20000).toISOString(),
  };
  const status = { week, state: "not_started", questions: [], answeredCount: 0, matchId: null };
  rememberWeeklyStatus(a, 1, status);
  expect(weeklyStatusCache.read(a, 1)).toBeUndefined();
  rememberWeeklyStatus(a, 1, { ...status, state: "awaiting_reveal" });
  expect(weeklyStatusCache.read(a, 1)?.state).toBe("awaiting_reveal");
  const cached = weeklyStatusCache.read(a, 1);
  const owner = new WeeklyEventOwner({
    read: async () => cached,
    matches: async () => [],
    write: async () => { throw Error("Cached status cannot authorize an answer"); },
    schedule: () => 1,
    cancel: () => {},
  }, cached);
  owner.start(() => true, cached)();
  expect(owner.snapshot().data).toBeNull();
  const stop = owner.start(() => true, cached);
  expect(owner.snapshot().data).toBe(cached);
  expect(owner.snapshot().verified).toBe(false);
  stop();
});

test("cached chat history requests an authoritative full page and replaces its old contents", async () => {
  const calls = [];
  const owner = new ChatController(id, a, { messages: [message], nextCursor: "old", verified: false }, {
    fetchPage: async (options) => {
      calls.push(options);
      return { messages: [], nextCursor: null };
    },
  });
  const stop = owner.start({ connected: false, on() {}, off() {}, emit() {} }, () => true);
  expect(owner.snapshot().messages).toHaveLength(1);
  expect(owner.snapshot().canSend).toBe(false);
  await owner.sync();
  expect(calls).toEqual([{}]);
  expect(owner.snapshot().messages).toEqual([]);
  expect(owner.snapshot().nextCursor).toBeNull();
  stop();
});

test("authentication transitions erase retained page data", async () => {
  const generation = authGeneration();
  friendsListCache.write(a, generation, empty);
  friendHistoryCache.write(a, generation, { messages: [message], nextCursor: null }, id);
  const ticket = await beginAuthTransition();
  endAuthTransition(ticket);
  expect(friendsListCache.read(a, generation)).toBeUndefined();
  expect(friendHistoryCache.read(a, generation, id)).toBeUndefined();
});

test("a reopened chat shows live arrivals immediately and catches up from the last HTTP message", async () => {
  const live = { ...message, id: "live", createdAt: new Date(now + 2000).toISOString() };
  const missed = { ...message, id: "missed", createdAt: new Date(now + 1000).toISOString() };
  const handlers = new Map();
  const socket = { connected: false, on: (name, fn) => handlers.set(name, fn), off() {}, emit() {} };
  let saved;
  const first = new ChatController(id, a, { messages: [], nextCursor: null, historyReady: false }, {
    fetchPage: async () => ({ messages: [message], nextCursor: "older" }),
    rememberPage: page => { saved = page; },
  });
  const stop = first.start(socket, () => true);
  await first.sync();
  handlers.get("message:new")(live);
  stop();
  let request;
  const reopened = new ChatController(id, a, saved, {
    fetchPage: async options => { request = options; return { messages: [missed, live] }; },
  });
  const close = reopened.start(socket, () => true);
  expect(reopened.snapshot().messages.map(m => m.id)).toEqual([message.id, live.id]);
  expect(reopened.snapshot().historyReady).toBe(true);
  await reopened.sync();
  expect(request).toEqual({ since: `${message.id}|${message.createdAt}` });
  expect(reopened.snapshot().messages.map(m => m.id)).toEqual([message.id, missed.id, live.id]);
  expect(reopened.snapshot().nextCursor).toBe("older");
  close();
});

test("a Friends preview survives a stale list read and remount, but not removal", async () => {
  const match = {
    id, status: "accepted", createdAt: message.createdAt, lastMessageAt: null,
    otherParticipant: null, latestMessage: null,
  };
  const stale = { ...empty, matches: [match] };
  let read = async () => stale;
  const deps = {
    read: () => read(),
    remember: data => friendsListCache.write(a, 1, data),
  };
  const owner = new FriendsBoardOwner(a, deps);
  const stop = owner.start(() => true);
  await owner.refresh();
  let finish;
  read = () => new Promise(resolve => { finish = resolve; });
  const pending = owner.refresh();
  const sent = { ...message, friendMatchId: id, content: "Latest text" };
  owner.receiveMessage(sent);
  expect(owner.snapshot().data.matches[0].latestMessage.content).toBe("Latest text");
  finish(stale);
  await pending;
  stop();
  const reopened = new FriendsBoardOwner(a, deps, friendsListCache.read(a, 1));
  const close = reopened.start(() => true);
  expect(reopened.snapshot().data.matches[0].latestMessage.content).toBe("Latest text");
  read = async () => empty;
  await reopened.refresh();
  expect(reopened.snapshot().data.matches).toEqual([]);
  close();
});
