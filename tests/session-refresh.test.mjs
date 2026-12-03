import { afterEach, expect, test } from "bun:test";
import { NextRequest } from "next/server";
const previousUrl = process.env.CM_SERVER_URL; process.env.CM_SERVER_URL ||= "http://refresh-test.invalid";
const { authenticatedProxy } = await import("../lib/server/authenticatedProxy");
const { invalidate, resolve, track } = await import("../lib/server/sessionCoordinator");
if (previousUrl === undefined) delete process.env.CM_SERVER_URL; else process.env.CM_SERVER_URL = previousUrl;
const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const jwt = (sub, exp = Math.floor(Date.now()/1000)+1800) => `e30.${Buffer.from(JSON.stringify({sub, exp})).toString("base64url")}.sig`;
const request = (at, rt, method = "GET", marker = "first") => new NextRequest("http://localhost/api/onboarding/answers/trait?x=1", { method, headers: { cookie: `cm_at=${at}; cm_rt=${rt}`, "x-onboarding-subject": marker, "content-type": "application/json" }, ...(method === "POST" ? { body: '{"answer":"a"}' } : {}) });
test("coalesces only same refresh token and validates transient responses", async () => {
 let calls = 0; globalThis.fetch = async (_url, init) => { calls++; await new Promise(r=>setTimeout(r, 20)); const rt = JSON.parse(init.body).refreshToken; return Response.json({ success: true, data: { accessToken: jwt(rt), refreshToken: rt } }); };
 const a = track("coalesce-a").current, b = track("coalesce-b").current;
 const results = await Promise.all([resolve(undefined,"coalesce-a",a),resolve(undefined,"coalesce-a",a),resolve(undefined,"coalesce-b",b)]);
 expect(calls).toBe(2); expect(results.map(x=>x.kind)).toEqual(["ok","ok","ok"]); expect(results[0].token).not.toBe(results[2].token);
 globalThis.fetch = async () => Response.json({success:true,data:{} });
 expect((await resolve(undefined,"malformed",track("malformed").current)).kind).toBe("unavailable");
 globalThis.fetch = async () => Response.json({success:false}, {status:429});
 expect((await resolve(undefined,"rate-limit",track("rate-limit").current)).kind).toBe("unavailable");
 globalThis.fetch = async () => Response.json({success:false}, {status:401});
 expect((await resolve(undefined,"revoked",track("revoked").current)).kind).toBe("invalid");
});
test("401 refreshes once and replays same POST and query with subject rechecked", async () => {
 const calls = []; globalThis.fetch = async (url,init) => { calls.push({url:String(url),init}); if (String(url).endsWith("/auth/refresh")) return Response.json({success:true,data:{accessToken:jwt("first"),refreshToken:"rt-replay"}}); if (String(url).endsWith("/users/me")) return Response.json({success:true,data:{id:"first",status:"active"}}); if (String(url).endsWith("/onboarding/status")) return Response.json({success:true,data:{onboardingStatus:"in_progress",onboardingStep:"trait_select",profileStatus:"pending",dating:{started:true},friends:{started:false,completed:false}}}); return calls.filter(c=>c.url.includes("answers/trait")).length === 1 ? Response.json({success:false},{status:401}) : Response.json({success:true,data:{ok:true}}); };
 const res = await authenticatedProxy(request(jwt("first"),"rt-replay","POST"),"answers/trait","POST",true);
 const writes = calls.filter(c=>c.url.includes("answers/trait"));
 expect(res.status).toBe(200); expect(writes).toHaveLength(2); expect(writes[0].url).toEndWith("?x=1"); expect(writes[1].init.body).toBe(writes[0].init.body); expect(res.cookies.get("cm_rt")?.value).toBe("rt-replay");
});
test("late original 401 after invalidation cannot refresh, replay or write cookies", async () => {
 let release; const gate = new Promise(r=>release=r); const calls=[];
 globalThis.fetch = async url => { calls.push(String(url)); await gate; return Response.json({success:false},{status:401}); };
 const pending = authenticatedProxy(request(jwt("first"),"rt-late"),"questions/trait","GET",true);
 await new Promise(r=>setTimeout(r,10)); invalidate("rt-late"); release(); const res=await pending;
 expect(res.status).toBe(503); expect(calls).toHaveLength(1); expect(res.headers.get("set-cookie")).toBeNull();
});
test("replay subject mismatch never forwards under changed token", async () => {
 const calls=[]; globalThis.fetch = async (url) => { calls.push(String(url)); return String(url).endsWith("/auth/refresh") ? Response.json({success:true,data:{accessToken:jwt("second"),refreshToken:"rt-subject"}}) : Response.json({success:false},{status:401}); };
 const res=await authenticatedProxy(request(jwt("first"),"rt-subject"),"questions/trait","GET",true);
 expect(res.status).toBe(409); expect(calls).toHaveLength(2);
});
test("malformed successful upstream GET envelopes become 502", async () => {
 for (const body of [{ success: true }, { success: "yes", data: {} }]) {
  globalThis.fetch = async () => Response.json(body);
  const res = await authenticatedProxy(request(jwt("first"),"rt-envelope"), "status", "GET", true);
  expect(res.status).toBe(502);
 }
});
test("malformed access JWT triggers refresh", async () => {
 let calls=0; globalThis.fetch=async () => { calls++; return Response.json({success:true,data:{accessToken:jwt("first"),refreshToken:"rt-shape"}}); };
 const tracked=track("rt-shape"); const result=await resolve(`x.${Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+1800})).toString("base64url")}`,"rt-shape",tracked.current); tracked.release();
 expect(result.kind).toBe("ok"); expect(calls).toBe(1);
});
test("invalidated refresh cannot join old in-flight refresh", async () => {
 let release; const gate=new Promise(r=>release=r); let calls=0;
 globalThis.fetch=async () => { calls++; await gate; return Response.json({success:true,data:{accessToken:jwt("first"),refreshToken:"rt-flight"}}); };
 const old=track("rt-flight"); const pending=resolve(undefined,"rt-flight",old.current); invalidate("rt-flight"); const next=track("rt-flight");
 expect((await resolve(undefined,"rt-flight",next.current)).kind).toBe("stale"); release(); expect((await pending).kind).toBe("stale"); expect(calls).toBe(1); old.release(); next.release();
});
test("released tracking entries do not exhaust capacity or block active sessions", () => {
 const live=track("rt-live");
 for(let i=0;i<1100;i++) { const temporary=track(`rt-temp-${i}`); expect(temporary.current()).toBe(true); temporary.release(); }
 expect(live.current()).toBe(true); live.release();
});
test("auth transition waits for delayed response body and rejects its stale result", async () => {
 const { sessionJson, beginAuthTransition, endAuthTransition } = await import("../lib/authLifecycle");
 let release; const gate=new Promise(r=>release=r);
 globalThis.fetch=async () => ({ status:200, json:async () => { await gate; return {success:true,data:{old:true}}; } });
 const pending=sessionJson("/api/cm/test").catch(e=>e); await new Promise(r=>setTimeout(r,1));
 const transition=beginAuthTransition(); release(); const result=await pending, ticket=await transition;
 expect(result).toBeInstanceOf(Error); expect(ticket).not.toBeNull(); endAuthTransition(ticket);
});
test("Proxy forwards unrelated encoded cookie bytes without decoding delimiters", async () => {
 const { proxy } = await import("../proxy");
 globalThis.fetch=async () => Response.json({success:true,data:{accessToken:jwt("first"),refreshToken:"rt-cookie"}});
 const req=new NextRequest("http://localhost/matches",{headers:{cookie:"theme=a%3Bb%3Dc; emoji=%E2%98%83; cm_rt=rt-cookie"}});
 const res=await proxy(req); const forwarded=res.headers.get("x-middleware-request-cookie");
 expect(forwarded).toContain("theme=a%3Bb%3Dc"); expect(forwarded).toContain("emoji=%E2%98%83"); expect(forwarded).toContain("cm_at=");
});
test("Proxy does not redirect an unsafe unauthenticated request", async () => {
 const { proxy } = await import("../proxy"); const res=await proxy(new NextRequest("http://localhost/onboarding",{method:"POST"}));
 expect(res.status).toBe(401); expect(res.headers.get("location")).toBeNull();
});
test("protected path detection leaves public login boot alone", async () => {
 const { isProtectedPath } = await import("../lib/authLifecycle");
 for (const path of ["/matches", "/matches/abc", "/onboarding", "/onboarding/photos", "/welcome"]) expect(isProtectedPath(path)).toBe(true);
 for (const path of ["/login", "/", "/matches-other", "/welcome-extra"]) expect(isProtectedPath(path)).toBe(false);
});
test("expired hanging tracking cannot release a newer entry", () => {
 const now=Date.now; let clock=now(); Date.now=()=>clock;
 try { const old=track("rt-expire"); clock+=31000; const next=track("rt-expire"); expect(old.current()).toBe(false); old.release(); expect(next.current()).toBe(true); next.release(); } finally { Date.now=now; }
});
test("separate module instances share the process coordinator", async () => {
 const copy = await import("../lib/server/sessionCoordinator.ts?copy=1");
 let calls=0; globalThis.fetch=async () => { calls++; await new Promise(r=>setTimeout(r,20)); return Response.json({success:true,data:{accessToken:jwt("first"),refreshToken:"rt-module"}}); };
 const a=track("rt-module"), b=copy.track("rt-module");
 const results=await Promise.all([resolve(undefined,"rt-module",a.current),copy.resolve(undefined,"rt-module",b.current)]);
 expect(calls).toBe(1); expect(results.map(x=>x.kind)).toEqual(["ok","ok"]); a.release(); b.release();
});

test("long scoped tracking survives thirty seconds and still respects logout", () => {
 const now=Date.now; let clock=now(); Date.now=()=>clock;
 try { const t=track("rt-long", 75000); clock+=31000; expect(t.current()).toBe(true); invalidate("rt-long"); expect(t.current()).toBe(false); clock+=31000; expect(t.current()).toBe(false); t.release(); } finally {Date.now=now;}
});

test("long Friends proxy response survives thirty seconds and logout invalidates a delayed response", async () => {
 const now=Date.now; let clock=now(); Date.now=()=>clock;
 try {
  for (const shouldInvalidate of [false,true]) {
   let release, entered; const gate=new Promise(r=>release=r), started=new Promise(r=>entered=r); const rt=`rt-friends-${shouldInvalidate}`;
   globalThis.fetch=async url => {if(String(url).endsWith("/users/me")) return Response.json({success:true,data:{id:"first",status:"active"}}); if(String(url).endsWith("/onboarding/status")) return Response.json({success:true,data:{onboardingStatus:"not_started",onboardingStep:"not_started",profileStatus:"pending",dating:{started:false},friends:{started:true,completed:false}}}); entered(); await gate; return Response.json({success:true,data:{status:"completed"}});};
   const pending=authenticatedProxy(request(jwt("first"),rt,"POST"),"friends/answers","POST",true); await started; clock+=31000; if (shouldInvalidate) invalidate(rt); release();
   const response=await pending; expect(response.status).toBe(shouldInvalidate ? 503 : 200); if (shouldInvalidate) expect(response.headers.get("set-cookie")).toBeNull();
  }
 } finally {Date.now=now;}
});

test("completed Dating blocks an open answer retake before mutation", async () => {
 let calls=[]; globalThis.fetch=async url => {calls.push(String(url)); if (String(url).includes("users/me")) return Response.json({success:true,data:{id:"first",status:"active"}}); if (String(url).includes("onboarding/status")) return Response.json({success:true,data:{onboardingStatus:"completed",onboardingStep:"completed",profileStatus:"ready",dating:{started:true},friends:{started:false,completed:false}}}); return Response.json({success:true,data:{}});};
 const response=await authenticatedProxy(request(jwt("first"),"rt-retake","POST"),"answers/open","POST",true);
 expect(response.status).toBe(409); expect(calls.some(url=>url.includes("answers/open"))).toBe(false);
});

test("Friends is protected and recovery rejects unsafe returns", async () => {
 const { isProtectedPath } = await import("../lib/authLifecycle"); const { GET } = await import("../app/api/auth/recover/route");
 expect(isProtectedPath("/friends")).toBe(true); expect(isProtectedPath("/friends-other")).toBe(false);
 const recover = value => GET(new NextRequest(`http://localhost/api/auth/recover?return=${encodeURIComponent(value)}`));
 expect((await recover("/friends?tab=one")).status).toBe(307);
 for (const value of ["//evil.test/friends", "https://evil.test/friends", "/friends/%2foutside", "/friends/../login", "/friends?__cm_retry=1", "/public"]) expect((await recover(value)).status).toBe(400);
});

test("guarded Dating write keeps bounded tracking through slow preflight", async () => {
 const now=Date.now; let clock=now(); Date.now=()=>clock;
 try {
  let release, entered; const gate=new Promise(r=>release=r), started=new Promise(r=>entered=r);
  globalThis.fetch=async url => { const path=String(url); if(path.endsWith("/users/me")) return Response.json({success:true,data:{id:"first",status:"active"}}); if(path.endsWith("/onboarding/status")) return Response.json({success:true,data:{onboardingStatus:"in_progress",onboardingStep:"profile_basics",profileStatus:"pending",dating:{started:true},friends:{started:false,completed:false}}}); entered(); await gate; return Response.json({success:true,data:{}}); };
  const pending=authenticatedProxy(request(jwt("first"),"rt-guarded","POST"),"answers/open","POST",true); await started; clock+=71000; release(); expect((await pending).status).toBe(200);
 } finally {Date.now=now;}
});

test("legacy photos accepts missing trait answer without rewinding the step", async () => {
 let writes=0; globalThis.fetch=async url => {const path=String(url); if(path.endsWith("/users/me")) return Response.json({success:true,data:{id:"first",status:"active"}}); if(path.endsWith("/onboarding/status")) return Response.json({success:true,data:{onboardingStatus:"in_progress",onboardingStep:"photos",nextTraitQuestionId:null,profileStatus:"pending",dating:{started:true},friends:{started:false,completed:false}}}); if(path.endsWith("/onboarding/questions/trait")) return Response.json({success:true,data:{questions:[{id:"q",prompt:"A question",optionA:"A",optionB:"B",position:1}],nextTraitQuestionId:"q"}}); writes++; return Response.json({success:true,data:{onboardingStep:"trait_select",percentage:50}});};
 const req = new NextRequest("http://localhost/api/onboarding/answers/trait", {method:"POST",headers:{cookie:`cm_at=${jwt("first")}; cm_rt=rt-legacy`,"x-onboarding-subject":"first","content-type":"application/json"},body:JSON.stringify({questionId:"q",choice:"a"})});
 const res=await authenticatedProxy(req,"answers/trait","POST",true); expect(res.status).toBe(200); expect(writes).toBe(1);
});

test("legacy trait recovery rejects retakes and unavailable or malformed catalogs before writing", async () => {
 for (const [label, next, code] of [["answered",null,409],["different","other",409],["malformed","q",502],["outage","q",503],["completed","q",409]]) {
  let writes=0, catalogs=0;
  globalThis.fetch=async url => {
   const path=String(url);
   if(path.endsWith("/users/me")) return Response.json({success:true,data:{id:"first",status:"active"}});
   if(path.endsWith("/onboarding/status")) return Response.json({success:true,data:{onboardingStatus:label==="completed"?"completed":"in_progress",onboardingStep:"photos",nextTraitQuestionId:null,profileStatus:"pending",dating:{started:true},friends:{started:false,completed:false}}});
   if(path.endsWith("/onboarding/questions/trait")) {
    catalogs++;
    if(label==="outage") return Response.json({success:false,error:"Catalog unavailable"},{status:503});
    return Response.json({success:true,data:{questions:label==="malformed"?[]:[{id:"q",prompt:"Question",optionA:"A",optionB:"B",position:1},{id:"other",prompt:"Other",optionA:"A",optionB:"B",position:2}],nextTraitQuestionId:next}});
   }
   writes++; return Response.json({success:true,data:{onboardingStep:"trait_select",percentage:50}});
  };
  const req=new NextRequest("http://localhost/api/onboarding/answers/trait",{method:"POST",headers:{cookie:`cm_at=${jwt("first")}; cm_rt=rt-legacy-${label}`,"x-onboarding-subject":"first","content-type":"application/json"},body:JSON.stringify({questionId:"q",choice:"a"})});
  const response=await authenticatedProxy(req,"answers/trait","POST",true);
  expect(response.status).toBe(code); expect(writes).toBe(0); expect(catalogs).toBe(label==="completed"?0:1);
 }
});

test('Explore is protected and SSR session recovery accepts its local return path',async()=>{
 const {isProtectedPath}=await import('../lib/authLifecycle');expect(isProtectedPath('/explore')).toBe(true);expect(isProtectedPath('/explore/anything')).toBe(true);
 const {GET}=await import('../app/api/auth/recover/route');globalThis.fetch=async(_url,init)=>Response.json({success:true,data:{accessToken:jwt('explore-owner'),refreshToken:JSON.parse(init.body).refreshToken}});
 const response=await GET(new NextRequest('http://localhost/api/auth/recover?return=%2Fexplore',{headers:{cookie:'cm_rt=explore-recovery-unique'}}));expect(response.status).toBe(307);expect(response.headers.get('location')).toBe('http://localhost/explore?__cm_retry=1');
});
