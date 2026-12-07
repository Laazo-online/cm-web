import { expect, test } from "bun:test";
import { validExplorePage, validExploreStatus } from "../lib/exploreContracts";
import { ExploreOwner } from "../lib/exploreOwner";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  R = "11111111-1111-4111-8111-111111111111";
const now = Date.now(),
  rotatesAt = new Date(now + 3600000).toISOString(),
  card = { pitch: "A thoughtful pitch", questions: [] };
const candidate = (id) => ({ candidateId: id, displayHandle: "Kite", card });
const status = (extra) => ({
  sendsRemainingToday: 2,
  requestSlotResetsAt: [],
  lockedCards: [],
  excludedCandidateIds: [],
  hasUnservedCandidates: false,
  rotatesAt,
  ...extra,
});
const page = (extra) => ({
  ...status(),
  ownCard: card,
  candidates: [candidate(B)],
  nextCursor: null,
  ...extra,
});
const gate = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
function fixture(extra = {}, snapshot) {
  let current = true,
    clock = now,
    n = 0;
  const timers = new Map(),
    calls = { pages: 0, status: 0, writes: 0, saved: [] };
  const owner = new ExploreOwner(
    A,
    {
      readStatus: async () => {
        calls.status++;
        return status();
      },
      readPage: async () => {
        calls.pages++;
        return page();
      },
      send: async (id) => {
        calls.writes++;
        return {
          id: R,
          recipientId: id,
          status: "pending",
          createdAt: new Date(clock).toISOString(),
        };
      },
      report: async () => {
        calls.writes++;
        return { reportId: R };
      },
      opened: async () => {},
      save: (value) => calls.saved.push(value),
      clear: () => {},
      now: () => clock,
      schedule: (fn, delay) => {
        timers.set(++n, { fn, delay });
        return n;
      },
      cancel: (id) => timers.delete(id),
      ...extra,
    },
    snapshot,
  );
  const stop = owner.start(() => current);
  return {
    owner,
    stop,
    calls,
    timers,
    advance: (ms) => (clock += ms),
    change: () => (current = false),
  };
}
test("Explore DTOs reject own/duplicate candidates, malformed dates, unsafe quota/cursors and foreign locks", () => {
  expect(validExplorePage(page(), A)).toBe(true);
  expect(validExploreStatus(status())).toBe(true);
  for (const p of [
    page({ candidates: [candidate(A)] }),
    page({ candidates: [candidate(B), candidate(B)] }),
    page({ nextCursor: -1 }),
    page({ sendsRemainingToday: 3 }),
    page({ rotatesAt: "bad" }),
    page({
      lockedCards: [
        {
          friendMatchId: R,
          recipientId: "bad",
          sentAt: rotatesAt,
          expiresAt: rotatesAt,
        },
      ],
    }),
  ])
    expect(validExplorePage(p, A)).toBe(false);
});
test("status refresh never replaces or consumes a served page; pagination appends/deduplicates", async () => {
  const f = fixture();
  await f.owner.refresh();
  expect(f.calls.pages).toBe(1);
  await f.owner.refresh();
  expect(f.calls.pages).toBe(1);
  expect(f.owner.snapshot().candidates[0].candidateId).toBe(B);
  f.stop();
  let p = 0;
  const x = fixture({
    readPage: async () =>
      ++p === 1
        ? page({ nextCursor: 4 })
        : page({ candidates: [candidate(B), candidate(C)], nextCursor: null }),
  });
  await x.owner.refresh();
  await x.owner.more();
  expect(x.owner.snapshot().candidates.map((c) => c.candidateId)).toEqual([
    B,
    C,
  ]);
  expect(x.owner.snapshot().servedIds).toHaveLength(2);
  x.stop();
});
test("restoring a served snapshot verifies status without consuming another batch", async () => {
  const f = fixture(
    {},
    {
      ownCard: card,
      candidates: [candidate(B)],
      servedIds: [B],
      openedIds: [],
      nextCursor: null,
      rotatesAt,
    },
  );
  await f.owner.refresh();
  expect(f.calls.pages).toBe(0);
  expect(f.owner.snapshot().revealed).toBe(true);
  f.stop();
});
test("same-frame sends are single-flight and a confirmed request survives status readback failure", async () => {
  const wait = gate();
  let writes = 0,
    fail = false;
  const f = fixture({
    send: async (id) => {
      writes++;
      await wait.promise;
      return {
        id: R,
        recipientId: id,
        status: "pending",
        createdAt: new Date(now).toISOString(),
      };
    },
    readStatus: async () => {
      if (fail) throw Error("status unavailable");
      return status();
    },
  });
  await f.owner.refresh();
  const first = f.owner.act(B, "send", "hello");
  await f.owner.act(B, "send", "hello");
  expect(writes).toBe(1);
  fail = true;
  wait.resolve();
  await first;
  expect(f.owner.snapshot().action.kind).toBe("saved");
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  expect(f.owner.snapshot().servedIds).toEqual([B]);
  expect(f.owner.snapshot().lockedCards[0].recipientId).toBe(B);
  expect(f.owner.snapshot().error).toContain("status");
  f.stop();
});
test("uncertain send requires explicit status verification; background refresh cannot unlock retry", async () => {
  let writes = 0;
  const f = fixture({
    send: async () => {
      writes++;
      throw Object.assign(Error("lost"), { uncertain: true });
    },
  });
  await f.owner.refresh();
  await f.owner.act(B, "send", "hello");
  expect(f.owner.snapshot().action.kind).toBe("uncertain");
  await f.owner.refresh(false);
  expect(f.owner.snapshot().retryAllowed).toBe(false);
  await f.owner.act(B, "send", "hello");
  expect(writes).toBe(1);
  await f.owner.refresh();
  expect(f.owner.snapshot().retryAllowed).toBe(true);
  f.stop();
});
test("status exclusions after uncertain report do not imply delivery and never reoffer the candidate", async () => {
  let excluded = false;
  const f = fixture({
    report: async () => {
      excluded = true;
      throw Object.assign(Error("lost"), { uncertain: true });
    },
    readStatus: async () =>
      status({ excludedCandidateIds: excluded ? [B] : [] }),
  });
  await f.owner.refresh();
  await f.owner.act(B, "report", "other", "details");
  await f.owner.refresh();
  expect(f.owner.snapshot().action.kind).toBe("changed");
  expect(f.owner.snapshot().retryAllowed).toBe(false);
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  f.stop();
});
test("request conflicts preserve real inbox/chat destinations and do not claim send success", async () => {
  const f = fixture({
    send: async () => {
      throw Object.assign(Error("Already requested"), {
        status: 409,
        uncertain: false,
        code: "ALREADY_REQUESTED",
        details: { action: "view_request", friendMatchId: R },
      });
    },
  });
  await f.owner.refresh();
  await f.owner.act(B, "send", "hello");
  expect(f.owner.snapshot().action.kind).toBe("conflict");
  expect(f.owner.snapshot().action.href).toBe("/friends?requestId=" + R);
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  f.stop();
});
test("report acknowledgment removes only its candidate without a locked tile or consumed quota", async () => {
  const f = fixture({
    readStatus: async () => status({ excludedCandidateIds: [B] }),
  });
  await f.owner.refresh();
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  f.stop();
  const x = fixture();
  await x.owner.refresh();
  await x.owner.act(B, "report", "spam");
  expect(x.owner.snapshot().action.kind).toBe("saved");
  expect(x.owner.snapshot().lockedCards).toHaveLength(0);
  expect(x.owner.snapshot().sendsRemainingToday).toBe(2);
  expect(x.owner.snapshot().servedIds).toEqual([B]);
  x.stop();
});
test("old status cannot restore quota/candidates after a confirmed write", async () => {
  const pending = gate();
  let reads = 0;
  const f = fixture({
    readStatus: async () =>
      ++reads === 2
        ? pending.promise
        : status({
            sendsRemainingToday: reads > 2 ? 1 : 2,
            excludedCandidateIds: reads > 2 ? [B] : [],
          }),
  });
  await f.owner.refresh();
  const read = f.owner.refresh();
  const write = f.owner.act(B, "send", "hello");
  pending.resolve(status());
  await read;
  await write;
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  expect(f.owner.snapshot().sendsRemainingToday).toBe(1);
  f.stop();
});
test("lost page response does not automatically consume another page; status permits an explicit new batch", async () => {
  let pages = 0;
  const f = fixture({
    readPage: async () => {
      pages++;
      throw Error("page lost");
    },
    readStatus: async () => status({ hasUnservedCandidates: true }),
  });
  await f.owner.refresh();
  await f.owner.refresh(false);
  expect(pages).toBe(1);
  await f.owner.refresh();
  expect(pages).toBe(1);
  await f.owner.more();
  expect(pages).toBe(2);
  f.stop();
});
test("rotations replace rather than mix batches, and stale/disposed work cannot populate another lifetime", async () => {
  let rotated = false;
  const next = new Date(now + 7200000).toISOString();
  const f = fixture({
    readStatus: async () => status({ rotatesAt: rotated ? next : rotatesAt }),
    readPage: async () =>
      page({
        rotatesAt: rotated ? next : rotatesAt,
        candidates: [candidate(rotated ? C : B)],
      }),
  });
  await f.owner.refresh();
  rotated = true;
  await f.owner.refresh();
  expect(f.owner.snapshot().candidates.map((c) => c.candidateId)).toEqual([C]);
  f.stop();
  const wait = gate(),
    x = fixture({ readStatus: () => wait.promise });
  const read = x.owner.refresh();
  x.stop();
  wait.resolve(status());
  await read;
  expect(x.owner.snapshot().revealed).toBe(false);
});

test("removed candidates still consume the eight-person budget and no replacement page is requested", async () => {
  const ids = Array.from(
    { length: 8 },
    (_, i) => `0000000${i}-1111-4111-8111-111111111111`,
  );
  let pages = 0;
  const f = fixture({
    readPage: async () => {
      pages++;
      return page({ candidates: ids.map(candidate), nextCursor: 4 });
    },
    readStatus: async () => status({ hasUnservedCandidates: true }),
  });
  await f.owner.refresh();
  await f.owner.act(ids[0], "report", "spam");
  await f.owner.more();
  expect(pages).toBe(1);
  expect(f.owner.snapshot().servedIds).toHaveLength(8);
  expect(f.owner.snapshot().candidates).toHaveLength(7);
  f.stop();
});
test("a page begun before a send filters confirmed exclusions and cannot restore old quota", async () => {
  const delayed = gate();
  let pages = 0,
    sent = false;
  const f = fixture({
    readPage: async () =>
      ++pages === 1 ? page({ nextCursor: 4 }) : delayed.promise,
    readStatus: async () =>
      status({
        sendsRemainingToday: sent ? 1 : 2,
        excludedCandidateIds: sent ? [B] : [],
      }),
    send: async () => {
      sent = true;
      return {
        id: R,
        recipientId: B,
        status: "pending",
        createdAt: new Date(now).toISOString(),
      };
    },
  });
  await f.owner.refresh();
  const more = f.owner.more();
  await f.owner.act(B, "send", "hello");
  delayed.resolve(
    page({ candidates: [candidate(B), candidate(C)], sendsRemainingToday: 2 }),
  );
  await more;
  await f.owner.refresh();
  expect(f.owner.snapshot().candidates.map((c) => c.candidateId)).toEqual([C]);
  expect(f.owner.snapshot().sendsRemainingToday).toBe(1);
  f.stop();
});
test("expired locked tiles disappear while slot resets require authoritative quota verification", async () => {
  let reads = 0;
  const expiry = new Date(now + 1000).toISOString(),
    reset = new Date(now + 2000).toISOString();
  const f = fixture({
    readStatus: async () => {
      reads++;
      return status({
        sendsRemainingToday: 1,
        requestSlotResetsAt: [reset],
        lockedCards: [
          {
            friendMatchId: R,
            recipientId: C,
            sentAt: new Date(now).toISOString(),
            expiresAt: expiry,
          },
        ],
      });
    },
  });
  await f.owner.refresh();
  const timer = [...f.timers.values()].sort((a, b) => a.delay - b.delay)[0];
  f.advance(1100);
  timer.fn();
  await f.owner.refresh(false);
  expect(f.owner.snapshot().lockedCards).toHaveLength(0);
  expect(f.owner.snapshot().sendsRemainingToday).toBe(1);
  expect(reads).toBeGreaterThan(1);
  expect(f.calls.pages).toBe(1);
  f.stop();
});
test("late mutation acknowledgments after account/lifetime change cannot save content", async () => {
  const wait = gate(),
    f = fixture({ send: () => wait.promise });
  await f.owner.refresh();
  const write = f.owner.act(B, "send", "hello");
  f.stop();
  wait.resolve({
    id: R,
    recipientId: B,
    status: "pending",
    createdAt: new Date(now).toISOString(),
  });
  await write;
  expect(f.owner.snapshot().action.kind).toBe("uncertain");
  expect(f.owner.snapshot().candidates[0].candidateId).toBe(B);
});
test("read authorization loss clears private cards and past rotation dates cannot loop timers", async () => {
  let forbidden = false;
  const f = fixture({
    readStatus: async () => {
      if (forbidden) throw Object.assign(Error("Unavailable"), { status: 403 });
      return status();
    },
  });
  await f.owner.refresh();
  forbidden = true;
  await f.owner.refresh();
  expect(f.owner.snapshot().restricted).toBe(true);
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  expect(f.owner.snapshot().ownCard).toBeNull();
  f.stop();
  const x = fixture({
    readStatus: async () =>
      status({ rotatesAt: new Date(now - 1).toISOString() }),
  });
  await x.owner.refresh();
  expect(x.owner.snapshot().verified).toBe(false);
  expect(x.calls.pages).toBe(0);
  expect(x.timers.size).toBe(0);
  x.stop();
});

test("a completed page consumes its unserved status hint until another authoritative status check", async () => {
  let pages = 0;
  const f = fixture({
    readPage: async () => {
      pages++;
      return page();
    },
    readStatus: async () => status({ hasUnservedCandidates: true }),
  });
  await f.owner.refresh();
  await f.owner.more();
  expect(pages).toBe(1);
  await f.owner.refresh();
  await f.owner.more();
  expect(pages).toBe(2);
  f.stop();
});
test("a stale page crossing rotation cannot prevent the fresh first batch from loading", async () => {
  const delayed = gate(),
    next = new Date(now + 7200000).toISOString();
  let rotated = false,
    pages = 0;
  const f = fixture({
    readStatus: async () => status({ rotatesAt: rotated ? next : rotatesAt }),
    readPage: async () => {
      pages++;
      return pages === 2
        ? delayed.promise
        : page({
            candidates: [candidate(rotated ? C : B)],
            nextCursor: rotated ? null : 4,
            rotatesAt: rotated ? next : rotatesAt,
          });
    },
  });
  await f.owner.refresh();
  const more = f.owner.more();
  rotated = true;
  await f.owner.refresh();
  delayed.resolve(page({ candidates: [candidate(B)], rotatesAt }));
  await more;
  await f.owner.refresh();
  expect(f.owner.snapshot().candidates.map((c) => c.candidateId)).toEqual([C]);
  expect(pages).toBe(3);
  f.stop();
});

test("a late authorized page cannot recreate private cache after a newer account restriction", async () => {
  const delayed = gate();
  let forbidden = false,
    pages = 0;
  const f = fixture({
    readStatus: async () => {
      if (forbidden) throw Object.assign(Error("Unavailable"), { status: 403 });
      return status();
    },
    readPage: async () =>
      ++pages === 1 ? page({ nextCursor: 4 }) : delayed.promise,
  });
  await f.owner.refresh();
  const more = f.owner.more();
  forbidden = true;
  await f.owner.refresh();
  const saved = f.calls.saved.length;
  delayed.resolve(page({ candidates: [candidate(C)] }));
  await more;
  expect(f.owner.snapshot().candidates).toHaveLength(0);
  expect(f.calls.saved.length).toBe(saved);
  expect(f.owner.snapshot().restricted).toBe(true);
  f.stop();
});

test("a cold or partial feed recovers eligible already-served cards like the phone app", async () => {
  for (const snapshot of [undefined, { ownCard: card, candidates: [candidate(B)], servedIds: [B], openedIds: [], nextCursor: null, rotatesAt }]) {
    const requests = [];
    const { owner, stop } = fixture({
      readStatus: async () => status({ servedCandidateIds: [B, C] }),
      readPage: async (cursor, restore) => {
        requests.push([cursor, restore]);
        return page({ candidates: restore ? [candidate(B), candidate(C)] : [] });
      },
    }, snapshot);
    await owner.refresh();
    await owner.refresh();
    expect(requests).toEqual([[0, true]]);
    expect(owner.snapshot().candidates.map(c => c.candidateId)).toEqual([B, C]);
    stop();
  }
});
