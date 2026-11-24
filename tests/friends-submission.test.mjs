import { expect, test } from "bun:test";
import { friendsOwner } from "../lib/friendsSubmission";
const deferred = () => {let resolve; const promise = new Promise(r => resolve = r); return {promise,resolve};};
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
