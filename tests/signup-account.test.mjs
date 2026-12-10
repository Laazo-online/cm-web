import { expect, test } from "bun:test";
import { readSignupAccount } from "../lib/signupAccount";

test("incomplete account checks stop signup", () => {
  for (const data of [null, undefined, {}, { exists: false }, { blocked: false },
    { exists: "false", blocked: false }, { exists: false, blocked: 0 }]) {
    expect(readSignupAccount(data).error).toBeTruthy();
  }
});

test("complete checks preserve existing and blocked account flags", () => {
  for (const exists of [true, false]) {
    for (const blocked of [true, false]) {
      expect(readSignupAccount({ exists, blocked })).toEqual({ exists, blocked, error: null });
    }
  }
});
