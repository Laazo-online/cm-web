import { expect, test } from "bun:test";
import { friendsOwner, friendsSubmissionDestination } from "../lib/friendsSubmission";
import { submitFriendsAnswers } from "../lib/onboarding";
const deferred = () => {let resolve; const promise = new Promise(r => resolve = r); return {promise,resolve};};
test("queued submissions land in Friends, with the ordinary Done path for other submissions", () => {
  expect(friendsSubmissionDestination({ kind: "queued" })).toBe("/friends");
  expect(friendsSubmissionDestination({ kind: "ready" })).toBe("/onboarding/friends/done");
  expect(friendsSubmissionDestination({ kind: "ambiguous" })).toBe("/onboarding/friends/done");
});
test("committed write with lost response checks readiness and prevents duplicate submission", async () => {
  const pending = deferred(); let posts = 0, reads = 0;
  const owner = friendsOwner("lost-user", 24);
  const first = owner.submit(async () => {posts++; return pending.promise;}, async () => ++reads > 1, async () => {});
  expect(owner.submit(async () => {posts++; return {error:null};}, async () => false)).toBe(first);
  pending.resolve({error:"connection lost", status:502});
  expect((await first).kind).toBe("ready"); expect(posts).toBe(1); expect(reads).toBe(2);
});
test("new auth generation cannot reuse previous user's pending owner", async () => {
  const old = friendsOwner("subject", 25); const pending = deferred();
  const first = old.submit(async () => pending.promise, async () => false, async () => {});
  const fresh = friendsOwner("subject", 26); expect(fresh).not.toBe(old); pending.resolve({error:"rejected", status:400}); expect((await first).kind).toBe("rejected");
});

test("a queued Friends submission reaches Done without a duplicate POST", async () => {
  const original = globalThis.fetch;
  let posts = 0;
  globalThis.fetch = async (url) => {
    if (String(url).endsWith("/users/me")) {
      return Response.json({ success: true, data: { id: "queued-user", status: "active" } });
    }
    posts++;
    return Response.json({ success: true, data: { status: "queued" } });
  };
  try {
    const owner = friendsOwner("queued-user", 29);
    const answers = ["a", "b", "c"].map((questionKey) => ({ questionKey, answerText: "Answer" }));
    const post = () => submitFriendsAnswers("queued-user", answers);
    const status = async () => false;
    expect((await owner.submit(post, status, async () => {})).kind).toBe("queued");
    expect((await owner.submit(post, status, async () => {})).kind).toBe("queued");
    expect(posts).toBe(1);
  } finally {
    globalThis.fetch = original;
  }
});

test("a queued status reconciles a lost response without retrying the write", async () => {
  const owner = friendsOwner("lost-queued", 30);
  let reads = 0;
  const result = await owner.submit(
    async () => ({ error: "Connection lost", status: 502 }),
    async () => (++reads === 1 ? false : "queued"),
    async () => {},
  );
  expect(result.kind).toBe("queued");
  expect(reads).toBe(2);
});

test("a terminal recovery clears the queued owner for a deliberate resubmission", async () => {
  const owner = friendsOwner("terminal-queued", 31);
  let posts = 0;
  const post = async () => {
    posts++;
    return { error: null, data: { status: "queued" } };
  };
  await owner.submit(post, async () => false);
  owner.allowRecovery();
  expect((await owner.submit(post, async () => false)).kind).toBe("queued");
  expect(posts).toBe(2);
});
