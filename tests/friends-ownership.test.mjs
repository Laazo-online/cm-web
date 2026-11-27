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

test("confirmed readiness wins deferred preflight false, error and late post", async () => {
 for (const scenario of ["false","error","post"]) {
  const owner=friendsOwner(`race-${scenario}`,40); const gate=deferred(); let posts=0, entered; const started=new Promise(r=>entered=r);
  const result=owner.submit(async()=>{posts++; entered(); return gate.promise;},async()=>{if(scenario==="post") return false; entered(); return gate.promise;},async()=>{});
  await started; owner.confirm(); if(scenario==="error") gate.resolve(Promise.reject(new Error("outage"))); else gate.resolve(scenario==="post" ? {error:"rejected",status:500} : false);
  expect((await result).kind).toBe("ready"); expect(owner.snapshot().kind).toBe("ready"); if(scenario!=="post") expect(posts).toBe(0);
 }
});

test("preflight restriction is a definite rejection without posting or polling", async () => {
 const { submitFriendsAnswers } = await import("../lib/onboarding"); const original = globalThis.fetch; let reads=0, posts=0;
 globalThis.fetch=async (url) => {if(String(url).includes("users/me")) return Response.json({success:true,data:{id:"user",status:"suspended"}}); posts++; return Response.json({success:true,data:{}});};
 try {const owner=friendsOwner("user-preflight", 45); const result=await owner.submit(()=>submitFriendsAnswers("user",[{questionKey:"a",answerText:"A"},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}]),async()=>{reads++;return false;},async()=>{}); expect(result.kind).toBe("rejected"); expect(result.error).toContain("unavailable"); expect(posts).toBe(0); expect(reads).toBe(1);} finally {globalThis.fetch=original;}
});

test("confirmed readiness during account preflight prevents the actual POST", async () => {
 const { submitFriendsAnswers }=await import("../lib/onboarding"); const old=globalThis.fetch; const gate=deferred(); let entered; const started=new Promise(r=>entered=r); let writes=0;
 globalThis.fetch=async url=>{ if(String(url).includes("users/me")){entered(); await gate.promise; return Response.json({success:true,data:{id:"preflight",status:"active"}});} writes++; return Response.json({success:true,data:{status:"completed"}}); };
 try {const owner=friendsOwner("preflight",47); const pending=owner.submit(()=>submitFriendsAnswers("preflight",[{questionKey:"a",answerText:"A"},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}],()=>owner.snapshot()?.kind !== "ready"),async()=>false,async()=>{}); await started; owner.confirm(); gate.resolve(); expect((await pending).kind).toBe("ready"); expect(writes).toBe(0);} finally {globalThis.fetch=old;}
});
