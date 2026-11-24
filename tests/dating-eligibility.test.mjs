import { expect, test } from "bun:test";
import { datingWriteAllowed } from "../lib/datingEligibility";
const status = {onboardingStatus:"in_progress",onboardingStep:"profile_basics", nextTraitQuestionId:"q"};
test("completed or wrong-step Dating writes cannot retake", () => {
 expect(datingWriteAllowed("answers/open", status)).toBe(true);
 expect(datingWriteAllowed("answers/open", {...status,onboardingStatus:"completed"})).toBe(false);
 expect(datingWriteAllowed("profile-basics", status)).toBe(false);
 expect(datingWriteAllowed("profile-basics", {...status,onboardingStep:"legacy_unknown"})).toBe(true);
 expect(datingWriteAllowed("photos/complete", {...status,onboardingStep:"trait_select",nextTraitQuestionId:null})).toBe(true);
 expect(datingWriteAllowed("photos/complete", {...status,onboardingStep:"trait_select",nextTraitQuestionId:"q"})).toBe(false);
 expect(datingWriteAllowed("answers/trait", {...status,onboardingStep:"photos",nextTraitQuestionId:"q"}, "q")).toBe(true);
 expect(datingWriteAllowed("answers/trait", {...status,onboardingStep:"photos",nextTraitQuestionId:null}, "q")).toBe(false);
 expect(datingWriteAllowed("answers/trait", {...status,onboardingStep:"photos",nextTraitQuestionId:"q"}, "other")).toBe(false);
});
