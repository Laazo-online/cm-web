import { expect, test } from "bun:test";
import { accountMessage } from "../lib/accountPresentation";
const account = {status:"active", profileStatus:"pending", admissionStatus:"pending_clearance", lookingFor:["woman","man"], waitlisted:true, pausedReason:null};
test("Dating readiness precedes admission and Friends-only ignores it", () => {
 expect(accountMessage(account,true)).toContain("being prepared");
 expect(accountMessage(account,false)).toBeNull();
 expect(accountMessage({...account, profileStatus:"failed"},true)).toContain("could not be prepared");
 expect(accountMessage({...account, profileStatus:"ready"},true)).toBe("Matches are handed out fairly, a few at a time.");
 expect(accountMessage({...account, status:"suspended"},false)).toContain("unavailable");
 expect(accountMessage({...account, status:"paused"},false)).toContain("paused");
});
