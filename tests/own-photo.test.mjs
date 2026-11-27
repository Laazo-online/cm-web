import {afterEach,expect,test} from "bun:test";
import {replaceOwnPhoto} from "../lib/profileMedia";
const original=globalThis.fetch;afterEach(()=>{globalThis.fetch=original;});
const ok=data=>Response.json({success:true,...(data===undefined?{}:{data})});
test("photo pipeline never confirms failed uploads or a changed initiating account",async()=>{
 for(const scenario of ["failed","changed"]){let active=true;const calls=[];globalThis.fetch=async(url,init)=>{calls.push(init.method);if(init.method==="POST")return ok({s3Key:"users/a/profile/1.jpg",uploadUrl:"https://storage.test/photo"});if(init.method==="PUT"){if(scenario==="changed")active=false;return new Response(null,{status:scenario==="failed"?500:200});}throw new Error("Unexpected confirmation");};const result=await replaceOwnPhoto("a",1,new Blob(["jpeg"],{type:"image/jpeg"}),()=>active);expect(result.acknowledged).toBe(false);expect(calls).toEqual(["POST","PUT"]);}
});
test("acknowledged no-data photo saves remain acknowledged when fresh photo read fails",async()=>{
 const calls=[];globalThis.fetch=async(url,init)=>{calls.push(init.method);if(init.method==="POST")return ok({s3Key:"users/a/profile/2.jpg",uploadUrl:"https://storage.test/photo"});if(init.method==="PUT")return new Response(null,{status:200});if(init.method==="PATCH"){expect(JSON.parse(init.body)).toEqual({s3Key:"users/a/profile/2.jpg"});return ok();}return Response.json({success:false,error:"Read unavailable"},{status:503});};const result=await replaceOwnPhoto("a",2,new Blob(["jpeg"],{type:"image/jpeg"}),()=>true);expect(result.acknowledged).toBe(true);expect(result.photos).toBeNull();expect(result.error).toContain("Photo saved");expect(calls).toEqual(["POST","PUT","PATCH","GET"]);
});
test("foreign allocation keys cannot receive uploaded bytes",async()=>{
 let calls=0;globalThis.fetch=async()=>{calls++;return ok({s3Key:"users/b/profile/1.jpg",uploadUrl:"https://storage.test/photo"});};expect((await replaceOwnPhoto("a",1,new Blob(["jpeg"],{type:"image/jpeg"}),()=>true)).acknowledged).toBe(false);expect(calls).toBe(1);
});
