import { expect, test } from "bun:test";
import { resolveOnboardingRoute, resolveDatingStepRoute, validFriendsCatalog } from "../lib/onboarding";
const fresh = { onboardingStatus: "not_started", onboardingStep: "not_started", profileStatus: "pending", dating: { started: false }, friends: { started: false, completed: false } };
test("ordinary entry prioritizes completed modes and durable starts", () => {
  expect(resolveOnboardingRoute(fresh)).toBe("/onboarding/choose-mode");
  expect(resolveOnboardingRoute({...fresh, friends: {started:true, completed:false}})).toBe("/onboarding/friends/questions");
  expect(resolveOnboardingRoute({...fresh, dating: {started:true}, friends: {started:true, completed:false}})).toBe("/onboarding/profile-basics");
  expect(resolveOnboardingRoute({...fresh, onboardingStep:"photos", friends: {started:true, completed:true}})).toBe("/friends");
  expect(resolveOnboardingRoute({...fresh, onboardingStatus:"completed", friends: {started:true, completed:true}})).toBe("/matches");
});
test("explicit Dating resumes exact step even with Friends complete", () => {
  expect(resolveDatingStepRoute({...fresh, onboardingStep:"trait_select", nextTraitQuestionId:null, friends:{started:true, completed:true}})).toBe("/onboarding/photos");
  expect(resolveDatingStepRoute({...fresh, onboardingStep:"trait_select", nextTraitQuestionId:"q"})).toBe("/onboarding/trait-questions");
});
test("a queued Friends-only profile resumes the inbox while established Dating stays accessible", () => {
  const pending = { ...fresh, friends: { started: true, completed: false, pitchRecovery: "queued" } };
  expect(resolveOnboardingRoute(pending)).toBe("/friends");
  expect(resolveOnboardingRoute({ ...pending, friends: { ...pending.friends, pitchRecovery: "unavailable" } })).toBe("/friends");
  expect(resolveOnboardingRoute({ ...pending, onboardingStatus: "completed" })).toBe("/matches");
});
test("catalog must have three distinct usable keys", () => {
  expect(validFriendsCatalog({questions:[{key:"a",text:"A"},{key:"b",text:"B"},{key:"c",text:"C"}]})).toBe(true);
  expect(validFriendsCatalog({questions:[{key:"a",text:"A"},{key:"a",text:"B"},{key:"c",text:"C"}]})).toBe(false);
});

test("step routing and malformed status matrix", async () => {
 const { validOnboardingStatus } = await import("../lib/onboarding");
 for (const [step, next, path] of [["not_started",null,"/onboarding/profile-basics"],["profile_basics",null,"/onboarding/open-questions"],["open_answers",null,"/onboarding/trait-questions"],["trait_select","q","/onboarding/trait-questions"],["trait_select",null,"/onboarding/photos"],["photos",null,"/onboarding/photos"]]) expect(resolveDatingStepRoute({...fresh,onboardingStep:step,nextTraitQuestionId:next})).toBe(path);
 expect(validOnboardingStatus(fresh)).toBe(true);
 for (const bad of [null, {}, {...fresh,friends:null}, {...fresh,dating:{}}, {...fresh,profileStatus:"unknown"}]) expect(validOnboardingStatus(bad)).toBe(false);
});
