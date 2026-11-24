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
test("catalog must have three distinct usable keys", () => {
  expect(validFriendsCatalog({questions:[{key:"a",text:"A"},{key:"b",text:"B"},{key:"c",text:"C"}]})).toBe(true);
  expect(validFriendsCatalog({questions:[{key:"a",text:"A"},{key:"a",text:"B"},{key:"c",text:"C"}]})).toBe(false);
});
