import { expect, test } from "bun:test";
import {
  clearExploreCache,
  readExploreCache,
  saveExploreCache,
} from "../lib/exploreCache";
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const snapshot = () => ({
  ownCard: { pitch: "mine" },
  candidates: [
    { candidateId: B, displayHandle: "Kite", card: { pitch: "theirs" } },
  ],
  servedIds: [B],
  openedIds: [B],
  nextCursor: null,
  rotatesAt: new Date(Date.now() + 3600000).toISOString(),
});
function storage() {
  const map = new Map();
  return {
    map,
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}
test("Explore snapshot is tab-scoped, bounded, detached, account-owned and expires at rotation", () => {
  const old = globalThis.window,
    s = storage();
  globalThis.window = { sessionStorage: s };
  try {
    clearExploreCache();
    const value = snapshot();
    saveExploreCache(A, value);
    value.candidates[0].card.pitch = "mutated";
    expect(readExploreCache(A).candidates[0].card.pitch).toBe("theirs");
    expect(readExploreCache(B)).toBeUndefined();
    expect(readExploreCache(A, Date.parse(value.rotatesAt))).toBeUndefined();
    expect(s.length).toBe(0);
  } finally {
    clearExploreCache();
    globalThis.window = old;
  }
});
test("corrupt tab snapshots are removed rather than trusted from a prior memory copy", () => {
  const old = globalThis.window,
    s = storage();
  globalThis.window = { sessionStorage: s };
  try {
    clearExploreCache();
    saveExploreCache(A, snapshot());
    s.setItem("cm:explore:v1:" + A, "{broken");
    expect(readExploreCache(A)).toBeUndefined();
    expect(s.length).toBe(0);
  } finally {
    clearExploreCache();
    globalThis.window = old;
  }
});
test("denied session storage retains a memory snapshot and clearing drops it", () => {
  const old = globalThis.window;
  globalThis.window = {
    get sessionStorage() {
      throw Error("disabled");
    },
  };
  try {
    clearExploreCache();
    saveExploreCache(A, snapshot());
    expect(readExploreCache(A).servedIds).toEqual([B]);
    clearExploreCache();
    expect(readExploreCache(A)).toBeUndefined();
  } finally {
    globalThis.window = old;
  }
});
