import { expect, test } from "bun:test";
import { SocketEligibility } from "../lib/socketEligibility";

test("only the current authenticated session can connect in a visible tab", () => {
  const state = new SocketEligibility();
  state.setVisible(true);
  expect(state.allowed(1)).toBe(false);
  state.setSession(1);
  expect(state.allowed(1)).toBe(true);
  expect(state.allowed(2)).toBe(false);
  state.setVisible(false);
  expect(state.allowed(1)).toBe(false);
  state.setVisible(true);
  expect(state.allowed(1)).toBe(true);
  state.setSession(null);
  expect(state.allowed(1)).toBe(false);
});
