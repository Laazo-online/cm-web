import { afterEach, expect, test } from "bun:test";
import { authGeneration, beginAuthTransition, endAuthTransition } from "../lib/authLifecycle";
import {
  clearYouCache,
  getCachedYouPhotos,
  getCachedYouProfile,
  invalidateYouPhotos,
  loadYouPhotos,
  loadYouProfile,
  updateCachedYouAccount,
} from "../lib/youCache";

const originalNow = Date.now;
afterEach(() => {
  clearYouCache();
  Date.now = originalNow;
});
const photos = (name) => [{ position: 1, photoUrl: "https://photos.test/" + name, expiresIn: 900 }];
const profile = {
  account: { id: "a", displayHandle: "First", status: "active" },
  status: { onboardingStatus: "completed" },
};

test("You shares an in-flight photo read, then reuses the signed URL until renewal is due", async () => {
  let now = 100_000;
  Date.now = () => now;
  let calls = 0;
  const read = async () => photos(String(++calls));
  const [first, concurrent] = await Promise.all([
    loadYouPhotos("a", 0, read),
    loadYouPhotos("a", 0, read),
  ]);
  expect(concurrent).toBe(first);
  expect(calls).toBe(1);
  now += 869_999;
  expect(await loadYouPhotos("a", 0, read)).toBe(first);
  now++;
  expect(await loadYouPhotos("a", 0, read)).toEqual(photos("2"));
  expect(calls).toBe(2);
});

test("a confirmed replacement invalidates old URLs and a racing photo response", async () => {
  await loadYouPhotos("a", 0, async () => photos("old"));
  let finish;
  const late = new Promise((resolve) => { finish = resolve; });
  const pending = loadYouPhotos("a", 0, () => late, true);
  invalidateYouPhotos("a", 0);
  expect(getCachedYouPhotos("a", 0)).toBeNull();
  const updated = await loadYouPhotos("a", 0, async () => photos("replacement"));
  finish(photos("stale"));
  expect(await pending).toBeUndefined();
  expect(getCachedYouPhotos("a", 0)).toBe(updated);
});

test("a profile edit supersedes an older refresh; a temporary failure preserves the profile", async () => {
  await loadYouProfile("a", 0, async () => profile);
  let finish;
  const late = new Promise((resolve) => { finish = resolve; });
  const refresh = loadYouProfile("a", 0, () => late, true);
  updateCachedYouAccount({ ...profile.account, displayHandle: "Updated" }, 0);
  finish(profile);
  expect(await refresh).toBeUndefined();
  const failure = Object.assign(new Error("Unavailable"), { status: 503 });
  await expect(loadYouProfile("a", 0, async () => { throw failure; }, true)).rejects.toBe(failure);
  expect(getCachedYouProfile("a", 0).account.displayHandle).toBe("Updated");
});

test("access loss and authentication changes clear private data and discard old responses", async () => {
  const generation = authGeneration();
  await loadYouProfile("a", generation, async () => profile);
  await loadYouPhotos("a", generation, async () => photos("old"));
  expect(getCachedYouPhotos("other", generation)).toBeNull();
  const denied = Object.assign(new Error("Forbidden"), { status: 403 });
  await expect(loadYouProfile("a", generation, async () => { throw denied; }, true)).rejects.toBe(denied);
  expect(getCachedYouPhotos("a", generation)).toBeNull();

  let finish;
  const late = new Promise((resolve) => { finish = resolve; });
  const pending = loadYouPhotos("a", generation, () => late);
  const ticket = await beginAuthTransition();
  endAuthTransition(ticket);
  finish(photos("old"));
  expect(await pending).toBeUndefined();
  expect(getCachedYouPhotos("a", generation)).toBeNull();
  expect(getCachedYouPhotos("a", authGeneration())).toBeNull();
});
