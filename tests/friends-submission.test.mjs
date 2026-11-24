import { expect, test } from "bun:test";
import { FriendsSubmission } from "../lib/friendsSubmission";
const deferred = () => {let resolve; const promise = new Promise(r => resolve = r); return {promise,resolve};};
test("committed write with lost response checks readiness and prevents duplicate submission", async () => {
  const pending = deferred(); let posts = 0, reads = 0;
  const submission = new FriendsSubmission(async () => {posts++; return pending.promise;}, async () => {reads++; return {completed:true};});
  const first = submission.run(); expect(submission.run()).toBe(first); pending.resolve({error:"connection lost"});
  expect(await first).toEqual({kind:"ready"}); expect(posts).toBe(1); expect(reads).toBe(1);
});
test("stale account results cannot advance journey", async () => {
  const pending = deferred(); let current = true;
  const submission = new FriendsSubmission(async () => pending.promise, async () => ({completed:true}), () => current);
  const result = submission.run(); current = false; pending.resolve({error:null}); expect(await result).toEqual({kind:"stale"});
});
