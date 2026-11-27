import {afterEach,expect,test} from "bun:test";
import {NextRequest} from "next/server";
const oldUrl=process.env.CM_SERVER_URL;process.env.CM_SERVER_URL||="http://media-test.invalid";
const {authenticatedProxy}=await import("../lib/server/authenticatedProxy");
const routes=await import("../app/api/cm/[...path]/route");
if(oldUrl===undefined)delete process.env.CM_SERVER_URL;else process.env.CM_SERVER_URL=oldUrl;
const original=globalThis.fetch;afterEach(()=>{globalThis.fetch=original;});
const jwt=sub=>`e30.${Buffer.from(JSON.stringify({sub,exp:Math.floor(Date.now()/1000)+1800})).toString("base64url")}.sig`;
const complete={onboardingStatus:"completed",onboardingStep:"photos",profileStatus:"ready",nextTraitQuestionId:null,dating:{started:true},friends:{started:true,completed:true}};
const ok=data=>Response.json({success:true,...(data===undefined?{}:{data})});
let sequence=0;
const request=(path,method,body,onboarding=false,pin="a")=>new NextRequest(`http://localhost/api/${onboarding?"onboarding":"cm"}/${path}`,{method,headers:{cookie:`cm_at=${jwt("a")}; cm_rt=media-${++sequence}`,"content-type":"application/json",...(pin?{[onboarding?"x-onboarding-subject":"x-account-subject"]:pin}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
test("explicit mode retakes map to supported answer endpoints with exact JSON",async()=>{
 const body={answers:[{questionKey:"a",answerText:"A"},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}]};
 for(const mode of ["dating","friends"]){const writes=[];globalThis.fetch=async(url,init)=>{if(String(url).endsWith("/users/me"))return ok({id:"a",status:"active"});if(String(url).endsWith("/onboarding/status"))return ok(complete);writes.push({url:String(url),method:init.method,body:JSON.parse(init.body)});return ok(mode==="dating"?{onboardingStep:"completed"}:{status:"completed"});};
 const response=await authenticatedProxy(request(`retake/${mode}`,"POST",body,true),`retake/${mode}`,"POST",true);expect(response.status).toBe(200);expect(writes).toHaveLength(1);expect(writes[0].url.endsWith(mode==="dating"?"/onboarding/answers/open":"/onboarding/friends/answers")).toBe(true);expect(writes[0].body).toEqual(body);expect(writes[0].method).toBe("POST");}
});
test("retakes require subject and completion while ordinary completed setup stays blocked",async()=>{
 for(const scenario of ["pin","incomplete","restricted","ordinary"]){let writes=0;globalThis.fetch=async(url,init)=>{if(init.method!=="GET")writes++;return ok(String(url).endsWith("/users/me")?{id:"a",status:scenario==="restricted"?"suspended":"active"}:{...complete,...(scenario==="incomplete"?{friends:{started:true,completed:false}}:{})});};const path=scenario==="ordinary"?"friends/answers":"retake/friends";const response=await authenticatedProxy(request(path,"POST",{},true,scenario==="pin"?"b":"a"),path,"POST",true);expect(response.status).toBe(scenario==="restricted"?403:409);expect(writes).toBe(0);}
});
test("own-photo allocation/confirmation only permits real slots and exact method pairs",async()=>{
 const calls=[];globalThis.fetch=async(url,init)=>{calls.push({url:String(url),init});if(String(url).endsWith("/users/me"))return ok({id:"a",status:"active"});if(String(url).endsWith("/onboarding/status"))return ok(complete);return ok();};
 for(const [path,method,code] of [["users/me/photos/1/upload-url","POST",200],["users/me/photos/3","PATCH",200],["users/me/photos/4","PATCH",405],["users/me/photos/1","DELETE",405],["users/me/photos/2/upload-url","PATCH",405]]){const req=request(path,method,{s3Key:"users/a/profile/3-test.jpg"});const response=await routes[method](req,{params:Promise.resolve({path:path.split("/")})});expect(response.status).toBe(code);}
 expect(calls.filter(x=>x.init.method!=="GET").map(x=>x.init.method)).toEqual(["POST","PATCH"]);
});
test("photo reads and writes require the current Dating subject and reject foreign keys",async()=>{
 for(const scenario of ["missing","incomplete","foreign"]){let writes=0;globalThis.fetch=async(url,init)=>{if(init.method!=="GET")writes++;return ok(String(url).endsWith("/users/me")?{id:"a",status:"active"}:{...complete,onboardingStatus:scenario==="incomplete"?"not_started":"completed"});};const path=scenario==="foreign"?"users/me/photos/1":"users/me/photos";const method=scenario==="foreign"?"PATCH":"GET";const response=await authenticatedProxy(request(path,method,method==="PATCH"?{s3Key:"users/b/profile/1.jpg"}:undefined,false,scenario==="missing"?null:"a"),path,method);expect(response.status).toBe(scenario==="foreign"?400:409);expect(writes).toBe(0);}
});
test("retake replay preserves body/query and rejects a changed refresh subject before another write",async()=>{
 for(const changed of [false,true]){
  const writes=[];globalThis.fetch=async(url,init)=>{
   const path=String(url);
   if(path.endsWith("/auth/refresh"))return ok({accessToken:jwt(changed?"b":"a"),refreshToken:JSON.parse(init.body).refreshToken});
   if(path.endsWith("/users/me"))return ok({id:"a",status:"active"});
   if(path.endsWith("/onboarding/status"))return ok(complete);
   writes.push({path,body:JSON.parse(init.body)});
   return writes.length===1?Response.json({success:false,error:"Expired"},{status:401}):ok({onboardingStep:"completed"});
  };
  const body={answers:[{questionKey:"a",answerText:"A"},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}]},base=request("retake/dating","POST",body,true);
  const req=new NextRequest(base.url+"?checkpoint=1",{method:"POST",headers:base.headers,body:JSON.stringify(body)});
  const response=await authenticatedProxy(req,"retake/dating","POST",true);expect(response.status).toBe(changed?409:200);expect(writes).toHaveLength(changed?1:2);
  for(const write of writes){expect(write.path.endsWith("/onboarding/answers/open?checkpoint=1")).toBe(true);expect(write.body).toEqual(body);}
 }
});
