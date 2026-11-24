import { expect, test } from "bun:test";
import { friendsOwner } from "../lib/friendsSubmission";
const deferred = () => {let resolve; const promise = new Promise(r => resolve = r); return {promise,resolve};};
test("owner survives page remount and blocks duplicate while request is in flight", async () => {
 const post=deferred(); let calls=0; const a=friendsOwner("a", 11), b=friendsOwner("a", 11);
 const first=a.submit(async()=>{calls++; return post.promise;},async()=>false, async()=>{});
 expect(b.submit(async()=>{calls++; return {error:null};},async()=>false,async()=>{})).toBe(first);
 post.resolve({error:null}); expect((await first).kind).toBe("acknowledged"); expect(calls).toBe(1);
 expect((await b.submit(async()=>{calls++;return {error:null};},async()=>false,async()=>{})).kind).toBe("acknowledged"); expect(calls).toBe(1);
});
test("definite rejection permits explicit retry and ambiguous late commit is recovered", async () => {
 const owner=friendsOwner("b",12); let calls=0;
 expect((await owner.submit(async()=>({error:"generation failed",status:500}),async()=>false,async()=>{})).kind).toBe("rejected");
 let reads=0; expect((await owner.submit(async()=>{calls++; return {error:"lost",status:502};},async()=>++reads > 1,async()=>{})).kind).toBe("ready"); expect(calls).toBe(1);
});

test("acknowledgement with readiness outage stays status-only and has bounded reads", async () => {
 const owner=friendsOwner("ack",13); let posts=0, reads=0;
 const result=await owner.submit(async()=>{posts++;return {error:null};},async()=>{reads++; if(reads===1)return false; throw new Error("outage");},async()=>{});
 expect(result.kind).toBe("acknowledged"); expect(reads).toBe(4);
 expect((await owner.submit(async()=>{posts++;return {error:null};},async()=>false,async()=>{})).kind).toBe("acknowledged"); expect(posts).toBe(1);
});
test("server 503 is a definite rejection but session unavailable is ambiguous", async () => {
 const owner=friendsOwner("reject",14);
 expect((await owner.submit(async()=>({error:"generation unavailable",status:503}),async()=>false,async()=>{})).kind).toBe("rejected");
 expect((await owner.submit(async()=>({error:"session unavailable",status:503,uncertain:true}),async()=>false,async()=>{})).kind).toBe("ambiguous");
});
