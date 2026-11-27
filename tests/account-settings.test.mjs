import { afterEach, expect, test } from "bun:test";
import { NextRequest } from "next/server";
const oldUrl=process.env.CM_SERVER_URL; process.env.CM_SERVER_URL ||= "http://account-test.invalid";
const {authenticatedProxy}=await import("../lib/server/authenticatedProxy");
const routes=await import("../app/api/cm/[...path]/route");
const {track}=await import("../lib/server/sessionCoordinator");
if(oldUrl===undefined)delete process.env.CM_SERVER_URL;else process.env.CM_SERVER_URL=oldUrl;
const oldFetch=globalThis.fetch;
afterEach(()=>{globalThis.fetch=oldFetch;});
const jwt=sub=>`e30.${Buffer.from(JSON.stringify({sub,exp:Math.floor(Date.now()/1000)+1800})).toString("base64url")}.sig`;
const profile=(extra={})=>({id:"account-a",displayHandle:"Blue Kite",status:"active",profileStatus:"ready",admissionStatus:"admitted",pausedReason:null,lookingFor:["man"],gender:"woman",age:23,agePreferenceMin:20,agePreferenceMax:28,waitlisted:false,...extra});
const status={onboardingStatus:"completed",onboardingStep:"photos",profileStatus:"ready",dating:{started:true},friends:{started:true,completed:true},nextTraitQuestionId:null};
let sequence=0;
const req=(path,method,body,pin="account-a",rt=`account-${++sequence}`)=>new NextRequest(`http://localhost/api/cm/${path}`,{method,headers:{cookie:`cm_at=${jwt("account-a")}; cm_rt=${rt}`,"content-type":"application/json",...(pin?{"x-account-subject":pin}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
const ok=data=>Response.json({success:true,...(data===undefined?{}:{data})});

test("new mutation routes reject unsupported method/path pairs without upstream work",async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;return ok({});};
 for(const [method,path] of [["POST","users/me"],["PATCH","users/other"],["DELETE","matches/a"],["POST","auth/logout"]]) {
  const response=await routes[method](req(path,method,{}),{params:Promise.resolve({path:path.split("/")})});expect(response.status).toBe(405);
 }
 expect(calls).toBe(0);
});
test("account mutations require the initiating subject before any upstream call",async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;return ok(profile());};
 for(const pin of [null,"account-b"])for(const [path,method] of [["users/me","PATCH"],["users/me","DELETE"],["users/me/unpause","POST"],["auth/change-password","POST"]]) {
  const response=await authenticatedProxy(req(path,method,{},pin),path,method);expect(response.status).toBe(409);
 }
 expect(calls).toBe(0);
});
test("preferences forward exact PATCH JSON after current Dating/account preflight",async()=>{
 const calls=[];const body={lookingFor:["man","non_binary"],agePreferenceMin:21,agePreferenceMax:29};
 globalThis.fetch=async(url,init)=>{calls.push({path:new URL(url).pathname,init});return ok(String(url).endsWith("/onboarding/status")?status:profile(body));};
 const response=await authenticatedProxy(req("users/me","PATCH",body),"users/me","PATCH");expect(response.status).toBe(200);
 const write=calls.find(x=>x.init.method==="PATCH");expect(write.path).toBe("/users/me");expect(JSON.parse(write.init.body)).toEqual(body);expect(response.headers.get("cache-control")).toBe("no-store");
});
test("incorrect current password is not replayed or treated as invalid session",async()=>{
 let posts=0,refreshes=0;
 globalThis.fetch=async(url,init)=>{if(String(url).endsWith("/auth/refresh")){refreshes++;return ok({accessToken:jwt("account-a"),refreshToken:"unexpected"});}if(init.method==="GET")return ok(profile());posts++;return Response.json({success:false,error:"Current password is incorrect"},{status:401});};
 const response=await authenticatedProxy(req("auth/change-password","POST",{currentPassword:"wrong",newPassword:"NewPassword1!"}),"auth/change-password","POST");
 expect(response.status).toBe(401);expect((await response.json()).code).toBe("OPERATION_REJECTED");expect(posts).toBe(1);expect(refreshes).toBe(0);expect(response.headers.get("set-cookie")).toBeNull();
});
test("acknowledged deletion accepts success without data and invalidates old cookie writers",async()=>{
 const rt="delete-tracked",pending=track(rt);const calls=[];
 globalThis.fetch=async(url,init)=>{calls.push(init.method);return init.method==="GET"?ok(profile()):ok();};
 try{const response=await authenticatedProxy(req("users/me","DELETE",undefined,"account-a",rt),"users/me","DELETE");expect(response.status).toBe(200);expect((await response.json()).success).toBe(true);expect(calls).toEqual(["GET","DELETE"]);expect(response.headers.get("set-cookie")).toContain("cm_at=;");expect(response.headers.get("set-cookie")).toContain("cm_rt=;");expect(pending.current()).toBe(false);}finally{pending.release();}
});
test("restriction and incomplete Dating prevent account mutations",async()=>{
 for(const restricted of [true,false]){
  let writes=0;globalThis.fetch=async(url,init)=>{if(init.method!=="GET")writes++;return ok(String(url).endsWith("/onboarding/status")?{...status,onboardingStatus:"not_started"}:profile(restricted?{status:"suspended"}:{}));};
  const path=restricted?"users/me/unpause":"users/me",method=restricted?"POST":"PATCH";
  const response=await authenticatedProxy(req(path,method,{}),path,method);expect(response.status).toBe(restricted?403:409);expect(writes).toBe(0);
 }
});
test("already active unpause reads server truth without resetting the inactivity marker",async()=>{
 let writes=0;globalThis.fetch=async(_url,init)=>{if(init.method!=="GET")writes++;return ok(profile());};
 const response=await authenticatedProxy(req("users/me/unpause","POST",{}),"users/me/unpause","POST");expect(response.status).toBe(200);expect((await response.json()).data.status).toBe("active");expect(writes).toBe(0);
});
test("refreshed account mismatch cannot forward an account mutation",async()=>{
 let writes=0;const rt="account-refresh-switch";
 globalThis.fetch=async(url,init)=>{if(String(url).endsWith("/auth/refresh"))return ok({accessToken:jwt("account-b"),refreshToken:rt});if(init.method==="GET")return Response.json({success:false,error:"Expired"},{status:401});writes++;return ok({updated:true});};
 const response=await authenticatedProxy(req("auth/change-password","POST",{},"account-a",rt),"auth/change-password","POST");expect(response.status).toBe(409);expect(writes).toBe(0);
});
