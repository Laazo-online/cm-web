import {afterEach,expect,test} from "bun:test";
import {authGeneration,beginAuthTransition,endAuthTransition,sessionJson} from "../lib/authLifecycle";
const original=globalThis.fetch;afterEach(()=>{globalThis.fetch=original;});
test("profile validation accepts server-derived age independently from preference bounds",async()=>{
 const {validAccountProfile}=await import("../lib/accountSettings");
 const profile={id:"a",displayHandle:null,status:"active",profileStatus:"ready",admissionStatus:"admitted",pausedReason:null,gender:"man",lookingFor:["woman"],age:126,agePreferenceMin:20,agePreferenceMax:30,waitlisted:false};
 expect(validAccountProfile(profile)).toBe(true);
 expect(validAccountProfile({...profile,agePreferenceMin:15})).toBe(false);
 expect(validAccountProfile({...profile,age:23.5})).toBe(false);
 expect(validAccountProfile({...profile,age:null,gender:null,lookingFor:null,agePreferenceMin:null,agePreferenceMax:null})).toBe(true);
});
test("preference and password validation rejects unsupported values before transport",async()=>{
 const api=await import("../lib/accountSettings");let calls=0;globalThis.fetch=async()=>{calls++;return Response.json({success:true});};
 for(const draft of [{lookingFor:[],agePreferenceMin:20,agePreferenceMax:30},{lookingFor:["man"],agePreferenceMin:31,agePreferenceMax:30},{lookingFor:["man"],agePreferenceMin:16.5,agePreferenceMax:30},{lookingFor:["man"],agePreferenceMin:15,agePreferenceMax:30}])expect(api.preferencesError(draft)).toBeTruthy();
 expect(api.preferencesError({lookingFor:["man"],agePreferenceMin:16,agePreferenceMax:120})).toBeNull();
 await expect(api.changeAccountPassword("a","old","weak","weak")).rejects.toThrow();
 await expect(api.changeAccountPassword("a","old","StrongPass1!","Different1!")).rejects.toThrow("match");expect(calls).toBe(0);
});
test("malformed or cross-subject mutation acknowledgments cannot become confirmed profile state",async()=>{
 const api=await import("../lib/accountSettings");globalThis.fetch=async()=>Response.json({success:true,data:{id:"b"}});
 await expect(api.savePreferences("a",{lookingFor:["man"],agePreferenceMin:20,agePreferenceMax:30})).rejects.toThrow("verify");
 await expect(api.changeAccountPassword("a","old","StrongPass1!","StrongPass1!")).rejects.toThrow("confirm");
});
test("deletion owns an exclusive auth transition and accepts no-data success",async()=>{
 const {deleteOwnAccount}=await import("../lib/accountSettings");let release,entered;const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);let calls=0;
 globalThis.fetch=async(url,init)=>{calls++;expect(url).toBe("/api/cm/users/me");expect(init.method).toBe("DELETE");expect(init.headers["x-account-subject"]).toBe("a");entered();await gate;return Response.json({success:true});};
 const before=authGeneration(),pending=deleteOwnAccount("a");await started;expect(await beginAuthTransition()).toBeNull();await expect(sessionJson("/api/onboarding/status")).rejects.toThrow("changing");
 release();const result=await pending;expect(result.error).toBeNull();expect(result.generation).toBe(before+1);expect(calls).toBe(1);
 const next=await beginAuthTransition();expect(next).not.toBeNull();endAuthTransition(next);
});
test("failed deletion releases transition without claiming success",async()=>{
 const {deleteOwnAccount}=await import("../lib/accountSettings");globalThis.fetch=async()=>{throw new Error("lost response");};const result=await deleteOwnAccount("a");expect(result.error).toContain("confirm");
 const next=await beginAuthTransition();expect(next).not.toBeNull();endAuthTransition(next);
});
test("failed deletion restores guarded clients only after revalidating the same available account",async()=>{
 const {deleteOwnAccount}=await import("../lib/accountSettings");const previous=globalThis.window;const events=[];globalThis.window={dispatchEvent:event=>events.push(event)};
 try{for(const verified of [{id:"a",status:"active"},{id:"b",status:"active"},{id:"a",status:"suspended"}]){
   events.length=0;globalThis.fetch=async(url,init)=>init?.method==="DELETE"?Response.json({success:false,error:"Unavailable"},{status:503}):Response.json({success:true,data:verified});
   const result=await deleteOwnAccount("a");expect(result.error).toBe("Unavailable");const restored=events.filter(e=>e.type==="cm-account-session-restored");expect(restored.length).toBe(verified.id==="a"&&verified.status==="active"?1:0);if(restored.length)expect(restored[0].detail).toEqual({subject:"a",generation:result.generation});
 }}finally{globalThis.window=previous;}
});
