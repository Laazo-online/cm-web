import { expect, test } from "bun:test";
import { forgetModeCompletion, readModeCompletion, rememberModeCompletion } from "../lib/server/modeCompletion";
const token = (sub, exp = Math.floor(Date.now()/1000) + 600) =>
  ["e30", Buffer.from(JSON.stringify({ sub, exp })).toString("base64url"), "fixture"].join(".");

test("a direct chat starts cold and only the confirmed session can reuse Dating completion", () => {
  const a = token("first"), b = token("second");
  expect(readModeCompletion(a, "dating")).toBeUndefined();
  const status = { onboardingStatus: "completed", friends: { completed: false } };
  rememberModeCompletion(a, status);
  expect(readModeCompletion(a, "dating")).toEqual(status);
  expect(readModeCompletion(b, "dating")).toBeUndefined();
  forgetModeCompletion(a);
  expect(readModeCompletion(a, "dating")).toBeUndefined();
  const expired = token("first", 1000);
  rememberModeCompletion(expired, status);
  expect(readModeCompletion(expired, "dating")).toBeUndefined();
});
