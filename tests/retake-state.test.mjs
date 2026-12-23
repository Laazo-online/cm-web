import {expect,test} from "bun:test";
test("each unconfirmed retake has its own bounded explicit-retry delay",async()=>{
 const {RetakeOwner}=await import("../lib/retakeState");const now=Date.now;let clock=now(),calls=0;Date.now=()=>clock;
 try{const owner=new RetakeOwner(),action=async()=>{calls++;return {error:"Lost response",uncertain:true};};await owner.submit(action);clock+=184999;await owner.submit(action);expect(calls).toBe(1);clock+=2;await owner.submit(action);expect(calls).toBe(2);await owner.submit(action);expect(calls).toBe(2);expect(owner.reset()).toBe(false);}finally{Date.now=now;}
});
test("a pending retake is owned across re-entry and cannot be mistaken for old completion",async()=>{
 const {RetakeOwner}=await import("../lib/retakeState");const owner=new RetakeOwner();let release,calls=0;const gate=new Promise(r=>release=r);
 const pending=owner.submit(async()=>{calls++;await gate;return {error:"Lost response",uncertain:true};});expect(owner.snapshot().kind).toBe("pending");expect(owner.submit(async()=>{calls++;return {error:null};})).toBe(pending);expect(owner.reset()).toBe(false);release();expect((await pending).kind).toBe("uncertain");expect(calls).toBe(1);expect(owner.reset()).toBe(false);
});
test("only an acknowledged retake is saved and explicit resets/retries respect outcomes",async()=>{
 const {RetakeOwner}=await import("../lib/retakeState");const owner=new RetakeOwner();expect((await owner.submit(async()=>({error:"Generation failed"}))).kind).toBe("failed");expect((await owner.submit(async()=>({error:null}))).kind).toBe("saved");let calls=0;await owner.submit(async()=>{calls++;return {error:null};});expect(calls).toBe(0);expect(owner.reset()).toBe(true);expect(owner.snapshot().kind).toBe("idle");
});
test("retake API accepts only the mode-specific acknowledgement and trims exact answers",async()=>{
 const {submitRetake}=await import("../lib/profileMedia");const old=globalThis.fetch;let seen;
 try{globalThis.fetch=async(url,init)=>{seen={url,init};return Response.json({success:true,data:{friends:{completed:true}}});};const answers=[{questionKey:"a",answerText:" A "},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}];expect((await submitRetake("a","friends",answers)).uncertain).toBe(true);expect(seen.url).toBe("/api/onboarding/retake/friends");expect(JSON.parse(seen.init.body).answers[0].answerText).toBe("A");globalThis.fetch=async()=>Response.json({success:true,data:{onboardingStep:"completed"}});expect((await submitRetake("a","dating",[{questionKey:"pitch_yourself",answerText:"My own pitch stays unchanged."}])).error).toBeNull();}finally{globalThis.fetch=old;}
});

for (const mode of ["dating", "friends"]) {
  test(`${mode} retake accepts an edit immediately after a content rejection`, async () => {
    const { RetakeOwner } = await import("../lib/retakeState");
    const { submitRetake } = await import("../lib/profileMedia");
    const owner = new RetakeOwner();
    const answers = mode === "dating" ? [{questionKey:"pitch_yourself",answerText:"First draft of my pitch."}] : ["a", "b", "c"].map(questionKey => ({ questionKey, answerText: "First draft" }));
    const originalFetch = globalThis.fetch;
    try {
      globalThis.fetch = async () => Response.json({success:false, error:"Edit your answers."}, {status:422});
      expect(await owner.submit(() => submitRetake("viewer",mode,answers))).toEqual({kind:"failed",error:"Edit your answers."});
      answers[0].answerText = "Edited answer with more detail.";
      globalThis.fetch = async (_url,init) => {
        expect(JSON.parse(init.body).answers[0].answerText).toBe("Edited answer with more detail.");
        return Response.json({success:true,data:mode === "dating" ? {onboardingStep:"completed"} : {status:"completed"}});
      };
      expect(await owner.submit(() => submitRetake("viewer",mode,answers))).toEqual({kind:"saved"});
    } finally { globalThis.fetch = originalFetch; }
  });
}

test("Dating edit restores one private draft and preserves the exact submitted pitch", async () => {
  const { getRetakeQuestions, submitRetake } = await import("../lib/profileMedia");
  const oldFetch = globalThis.fetch;
  const pitch = {questionKey:"pitch_yourself",answerText:"  I love badminton and late night chai!  "};
  try {
    globalThis.fetch = async () => Response.json({success:true,data:{questions:[],answers:[pitch]}});
    expect(await getRetakeQuestions("viewer","dating")).toEqual([{key:pitch.questionKey,text:"Pitch yourself",answerText:pitch.answerText}]);
    let body;
    globalThis.fetch = async (_url,init) => {
      body = JSON.parse(init.body);
      return Response.json({success:true,data:{onboardingStep:"completed"}});
    };
    expect((await submitRetake("viewer","dating",[{...pitch,answerText:" ".repeat(20)}])).error).toBeTruthy();
    expect(body).toBeUndefined();
    expect(await submitRetake("viewer","dating",[pitch])).toEqual({error:null});
    expect(body).toEqual({answers:[pitch]});
  } finally {
    globalThis.fetch = oldFetch;
  }
});
