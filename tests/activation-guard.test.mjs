import { expect, test } from "bun:test";
import { ActivationGuard } from "../lib/activationGuard";
test("refresh releases busy and invalidates a delayed activation", async () => {
 let busy=false, navigated=false, release; const pending=new Promise(r=>release=r); const guard=new ActivationGuard(value=>{busy=value;});
 const ticket=guard.begin(); const result=(async()=>{await pending;if(guard.current(ticket))navigated=true;})(); expect(busy).toBe(true); guard.invalidate(); expect(busy).toBe(false); release(); await result; expect(navigated).toBe(false); expect(guard.begin()).not.toBe(ticket);
});
