import { expect, test } from "bun:test";
import { checkFriendsDone } from "../lib/friendsDone";
test("confirmed readiness uses availability without a fourth status read; direct Done checks status", async () => {
 let reads=0, checks=0; const status=async()=>{reads++;return {completed:true};}, available=async()=>{checks++;return null;};
 expect(await checkFriendsDone({kind:"ready"},status,available)).toEqual({ready:true,error:null}); expect(reads).toBe(0); expect(checks).toBe(1);
 expect(await checkFriendsDone(null,status,available)).toEqual({ready:true,error:null}); expect(reads).toBe(1);
});
