import { expect, test } from "bun:test";
import { checkFriendsDone } from "../lib/friendsDone";
test("confirmed readiness uses availability without a fourth status read; direct Done checks status", async () => {
 let reads=0, checks=0; const status=async()=>{reads++;return {completed:true};}, available=async()=>{checks++;return null;};
 expect(await checkFriendsDone({kind:"ready"},status,available)).toEqual({ready:true,error:null}); expect(reads).toBe(0); expect(checks).toBe(1);
 expect(await checkFriendsDone(null,status,available)).toEqual({ready:true,error:null}); expect(reads).toBe(1);
});

test("queued Friends recovery is refreshed until the server reports completion", async () => {
  const available = async () => null;
  expect(await checkFriendsDone({ kind: "queued" }, async () => ({ completed: false, pitchRecovery: "queued", datingReady: true }), available)).toEqual({
    ready: false, error: null, recovery: "queued", datingReady: true,
  });
  expect(await checkFriendsDone({ kind: "queued" }, async () => ({ completed: true }), available)).toEqual({ ready: true, error: null });
  expect(await checkFriendsDone(null, async () => ({ completed: false, pitchRecovery: "unavailable" }), available)).toEqual({
    ready: false, error: null, recovery: "unavailable",
  });
});

test("a transient status error retains queued recovery and a restricted account cannot enter", async () => {
  const previous = { kind: "queued" };
  const unavailable = async () => null;
  expect(await checkFriendsDone(previous, async () => { throw new Error("Status temporarily unavailable"); }, unavailable)).toEqual({
    ready: false, error: "Status temporarily unavailable", recovery: "queued",
  });
  expect(await checkFriendsDone(previous, async () => ({ completed: true }), async () => "Your account is unavailable.")).toEqual({
    ready: false, error: "Your account is unavailable.",
  });
});
