import { test, expect } from "bun:test";
import {
  ThreadActions,
  actionPayload,
  validRevealStatus,
  validRevealedPhotos,
} from "../lib/threadActions";
const empty = { selfReady: false, otherReady: false, revealed: false },
  mutual = { selfReady: true, otherReady: true, revealed: true };
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
class Socket {
  connected = true;
  volatile = this;
  sendBuffer = [];
  listeners = new Map();
  sent = [];
  on(name, fn) {
    const entries = this.listeners.get(name) ?? new Set();
    entries.add(fn);
    this.listeners.set(name, entries);
  }
  off(name, fn) {
    this.listeners.get(name)?.delete(fn);
  }
  emit(name, payload) {
    this.sent.push({ name, payload });
  }
  receive(name, payload) {
    for (const fn of this.listeners.get(name) ?? []) fn(payload);
  }
}
function fixture(deps = {}, initial = empty) {
  const socket = new Socket(),
    timers = new Map();
  let now = 100,
    id = 0,
    ended = 0;
  const owner = new ThreadActions("match", initial, {
    readStatus: async () => empty,
    readPhotos: async () => ({
      photos: [{ position: 1, photoUrl: "https://images.example/one.jpg" }],
      expiresIn: 2,
    }),
    isActive: async () => true,
    onEnded: () => ended++,
    now: () => now,
    schedule: (fn, delay) => {
      timers.set(++id, { fn, at: now + delay });
      return id;
    },
    cancel: (id) => timers.delete(id),
    ...deps,
  });
  owner.setCanSend(true);
  const dispose = owner.start(socket, () => true);
  const advance = async (ms) => {
    const until = now + ms;
    for (let i = 0; i < 100; i++) {
      const next = [...timers.entries()]
        .filter(([, t]) => t.at <= until)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      now = next[1].at;
      timers.delete(next[0]);
      next[1].fn();
      await Promise.resolve();
      await Promise.resolve();
    }
    now = until;
  };
  return { owner, socket, timers, advance, dispose, ended: () => ended };
}
test("report/unmatch wire bodies match current reason contracts and trim only other details", () => {
  expect(() => actionPayload("match", "invalid")).toThrow();
  expect(actionPayload("match", "report", "other", "  evidence  ")).toEqual({
    event: "report:user",
    body: { matchId: "match", reason: "other", details: "evidence" },
  });
  for (const reason of [
    "spam",
    "harassment",
    "fake_profile",
    "inappropriate_behaviour",
  ])
    expect(actionPayload("match", "report", reason, "ignored").body).toEqual({
      matchId: "match",
      reason,
    });
  for (const reason of ["no_connection", "found_someone", "not_ready", "other"])
    expect(actionPayload("match", "unmatch", reason, "ignored").body).toEqual({
      matchId: "match",
    });
  expect(actionPayload("match", "unmatch", "inactive").body).toEqual({
    matchId: "match",
    reason: "inactive",
  });
  expect(() => actionPayload("match", "report", "invalid")).toThrow();
  expect(() => actionPayload("match", "unmatch")).toThrow();
});
test("reveal/photo DTOs fail closed for inconsistent readiness, slots, unsafe URLs and expiry", () => {
  expect(validRevealStatus(mutual)).toBe(true);
  expect(validRevealStatus({ ...empty, revealed: true })).toBe(false);
  expect(validRevealStatus({ ...empty, selfReady: "yes" })).toBe(false);
  const good = {
    photos: [{ position: 1, photoUrl: "https://example.org/1" }],
    expiresIn: 900,
  };
  expect(validRevealedPhotos(good)).toBe(true);
  for (const bad of [
    { ...good, expiresIn: 0 },
    { ...good, photos: [...good.photos, ...good.photos] },
    { ...good, photos: [{ position: 4, photoUrl: "https://example.org/1" }] },
    { ...good, photos: [{ position: 1, photoUrl: "javascript:alert(1)" }] },
    {
      ...good,
      photos: [{ position: 1, photoUrl: "https://user:secret@example.org/1" }],
    },
  ])
    expect(validRevealedPhotos(bad)).toBe(false);
});
test("first consent is not optimistic; another-person request never confirms self consent", async () => {
  let server = empty;
  const f = fixture({ readStatus: async () => server });
  await f.owner.refreshStatus();
  expect(f.owner.submit("consent")).toBe(true);
  expect(f.owner.submit("consent")).toBe(false);
  expect(f.owner.snapshot().status.selfReady).toBe(false);
  f.socket.receive("photo:requested", { matchId: "match" });
  expect(f.owner.snapshot().status.otherReady).toBe(true);
  expect(f.owner.snapshot().busy).toBe("consent");
  server = { ...empty, selfReady: true };
  await f.owner.refreshStatus();
  expect(f.owner.snapshot().busy).toBeNull();
  expect(f.socket.sent.filter((x) => x.name === "photo:request")).toHaveLength(
    1,
  );
  f.dispose();
});
test("one thread owns pending actions across dialog close and shared errors cannot fail them", async () => {
  const f = fixture();
  await f.owner.refreshStatus();
  f.owner.open();
  expect(f.owner.submit("report", "other", "draft")).toBe(true);
  f.owner.close();
  expect(f.owner.submit("block")).toBe(false);
  for (const payload of [
    { code: "INTERNAL_ERROR", message: "unrelated" },
    { matchId: "elsewhere", code: "MATCH_NOT_ACTIVE" },
    { matchId: "match", code: "INVALID_PAYLOAD" },
  ])
    f.socket.receive("room:error", payload);
  expect(f.owner.snapshot().busy).toBe("report");
  expect(f.owner.snapshot().ended).toBe(false);
  await f.advance(12001);
  expect(f.owner.snapshot().uncertain).toBe("report");
  expect(f.owner.submit("report", "other", "draft")).toBe(false);
  expect(f.socket.sent).toHaveLength(1);
  f.dispose();
});
test("uncertain moderation requires explicit current match verification before a deliberate retry", async () => {
  let active = true;
  const f = fixture({ isActive: async () => active });
  f.owner.submit("unmatch", "inactive");
  await f.advance(12001);
  await f.owner.checkMatch();
  expect(f.owner.snapshot().retryAllowed).toBe(true);
  expect(f.owner.submit("unmatch", "inactive")).toBe(true);
  expect(f.socket.sent.map((x) => x.payload)).toEqual([
    { matchId: "match", reason: "inactive" },
    { matchId: "match", reason: "inactive" },
  ]);
  await f.advance(12001);
  active = false;
  await f.owner.checkMatch();
  expect(f.owner.snapshot().ended).toBe(true);
  expect(f.ended()).toBe(1);
  f.dispose();
});
test("offline clicks never queue mutations and reconnect refreshes state without replay", async () => {
  const f = fixture();
  f.socket.connected = false;
  expect(f.owner.submit("block")).toBe(false);
  expect(f.socket.sent).toHaveLength(0);
  f.socket.connected = true;
  f.socket.receive("connect");
  await f.owner.refreshStatus();
  expect(f.socket.sent).toHaveLength(0);
  f.dispose();
});
test("a newer reveal event wins a stale HTTP false response and photos load only while open", async () => {
  const gate = deferred();
  let reads = 0;
  const f = fixture({
    readStatus: () => gate.promise,
    readPhotos: async () => {
      reads++;
      return { photos: [], expiresIn: 900 };
    },
  });
  f.socket.receive("photo:revealed", { matchId: "match" });
  gate.resolve(empty);
  await f.owner.refreshStatus();
  expect(f.owner.snapshot().status).toEqual(mutual);
  expect(reads).toBe(0);
  f.owner.open();
  await f.owner.refreshPhotos();
  expect(reads).toBe(1);
  f.dispose();
});
test("photo failure/expiry recovery is separate from confirmed consent and image healing is bounded", async () => {
  let fail = true,
    reads = 0;
  const f = fixture(
    {
      readStatus: async () => mutual,
      readPhotos: async () => {
        reads++;
        if (fail) throw Error("Storage unavailable");
        return {
          photos: [{ position: 1, photoUrl: "https://images.example/1" }],
          expiresIn: 2,
        };
      },
    },
    mutual,
  );
  f.owner.open();
  await f.owner.refreshPhotos();
  expect(f.owner.snapshot().photoError).toContain("Storage");
  expect(f.owner.snapshot().status.revealed).toBe(true);
  fail = false;
  await f.owner.refreshPhotos(true);
  expect(f.owner.snapshot().photos).toHaveLength(1);
  await f.advance(2001);
  await f.owner.refreshPhotos();
  expect(reads).toBeGreaterThan(2);
  f.owner.imageFailed();
  await Promise.resolve();
  await Promise.resolve();
  f.owner.imageFailed();
  const attempts = reads;
  await Promise.resolve();
  expect(reads).toBe(attempts);
  expect(f.owner.snapshot().photoError).toBeTruthy();
  f.dispose();
});
test("closing and reopening invalidates an old photo read and drops signed URLs", async () => {
  const gate = deferred();
  let count = 0;
  const f = fixture(
    {
      readStatus: async () => mutual,
      readPhotos: () =>
        ++count === 1
          ? gate.promise
          : Promise.resolve({
              photos: [{ position: 2, photoUrl: "https://images.example/new" }],
              expiresIn: 900,
            }),
    },
    mutual,
  );
  f.owner.open();
  const old = f.owner.refreshPhotos();
  f.owner.close();
  f.owner.open();
  await f.owner.refreshPhotos();
  gate.resolve({
    photos: [{ position: 1, photoUrl: "https://images.example/old" }],
    expiresIn: 900,
  });
  await old;
  expect(f.owner.snapshot().photos[0].position).toBe(2);
  f.owner.close();
  expect(f.owner.snapshot().photos).toBeNull();
  f.dispose();
});
test("ended matches clear private URLs/state and delayed reads cannot revive them", async () => {
  const gate = deferred();
  const f = fixture({ readStatus: () => gate.promise }, mutual);
  f.owner.open();
  await f.owner.refreshPhotos();
  f.socket.receive("match:ended", { matchId: "other" });
  expect(f.owner.snapshot().ended).toBe(false);
  f.socket.receive("match:ended", { matchId: "match", reason: "reported" });
  gate.resolve(mutual);
  await f.owner.refreshStatus();
  expect(f.owner.snapshot().photos).toBeNull();
  expect(f.owner.snapshot().status).toBeNull();
  expect(f.owner.snapshot().open).toBe(false);
  expect(f.owner.submit("consent")).toBe(false);
  expect(f.ended()).toBe(1);
  f.dispose();
});
test("disposed and changed-account lifetimes cannot apply old reads or emit actions", async () => {
  const gate = deferred(),
    f = fixture({ readStatus: () => gate.promise });
  const pending = f.owner.refreshStatus();
  f.dispose();
  let current = true;
  const stop = f.owner.start(f.socket, () => current);
  current = false;
  gate.resolve(mutual);
  await pending;
  f.socket.receive("photo:revealed", { matchId: "match" });
  expect(f.owner.snapshot().status).toEqual(empty);
  expect(f.owner.submit("block")).toBe(false);
  stop();
});
test("a reveal event arriving during an availability probe cannot be overwritten by the older status snapshot", async () => {
  const active = deferred();
  const f = fixture(
    { isActive: () => active.promise },
    { selfReady: false, otherReady: true, revealed: false },
  );
  const pending = f.owner.refreshStatus();
  await Promise.resolve();
  await Promise.resolve();
  f.socket.receive("photo:revealed", { matchId: "match" });
  active.resolve(true);
  await pending;
  expect(f.owner.snapshot().status).toEqual(mutual);
  f.dispose();
});
test("background/reconnect verification cannot unlock an uncertain moderation retry", async () => {
  const f = fixture();
  f.owner.submit("report", "spam");
  await f.advance(12001);
  await f.owner.checkMatch(false);
  expect(f.owner.snapshot().retryAllowed).toBe(false);
  f.socket.receive("connect");
  await Promise.resolve();
  await Promise.resolve();
  expect(f.owner.snapshot().retryAllowed).toBe(false);
  await f.owner.checkMatch();
  expect(f.owner.snapshot().retryAllowed).toBe(true);
  f.dispose();
});
test("consent verification stops after its bounded reads and never replays automatically", async () => {
  let reads = 0;
  const f = fixture({
    readStatus: async () => {
      reads++;
      return empty;
    },
  });
  f.owner.submit("consent");
  await f.advance(12001);
  expect(f.owner.snapshot().uncertain).toBe("consent");
  expect(reads).toBeLessThanOrEqual(5);
  const count = reads;
  await f.advance(60000);
  expect(reads).toBe(count);
  expect(f.socket.sent).toHaveLength(1);
  f.dispose();
});

test("safety commands cannot survive a heartbeat expiry in the send buffer", () => {
  for (const [kind, reason] of [["unmatch", "inactive"], ["block"], ["report", "other"]]) {
    const f = fixture();
    const previous = { data: ["unrelated"] };
    f.socket.sendBuffer.push(previous);
    f.socket.volatile = {
      emit(name, payload) { f.socket.sendBuffer.push({ data: [name, payload] }); },
    };
    expect(f.owner.submit(kind, reason)).toBe(true);
    expect(f.socket.sent).toEqual([]);
    expect(f.socket.sendBuffer).toEqual([previous]);
    expect(f.owner.snapshot().uncertain).toBe(kind);
    f.dispose();
  }
});

test("reopening revealed photos reuses signed URLs only until their original expiry", async () => {
  let entry, requests = 0;
  const f = fixture({
    photoCache: { read: () => entry, write: value => { entry = value; }, clear: () => { entry = undefined; } },
    readStatus: async () => mutual,
    readPhotos: async () => ({
      photos: [{ position: 1, photoUrl: `https://images.example/${++requests}` }],
      expiresIn: 2,
    }),
  }, mutual);
  f.owner.open();
  await f.owner.refreshPhotos();
  f.owner.close();
  await f.advance(1500);
  f.owner.open();
  expect(f.owner.snapshot().photos[0].photoUrl).toBe("https://images.example/1");
  expect(requests).toBe(1);
  await f.advance(501);
  expect(requests).toBe(2);
  f.owner.end();
  expect(entry).toBeUndefined();
});
