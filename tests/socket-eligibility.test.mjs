import { expect, test } from "bun:test";
import { SocketEligibility } from "../lib/socketEligibility";
test("reconnect only while confirmed Dating shell owns realtime", () => {
 const state=new SocketEligibility(); expect(state.allowed()).toBe(false); const release=state.enter(); expect(state.allowed()).toBe(true); release(); expect(state.allowed()).toBe(false);
});
