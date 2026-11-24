import { expect, test } from "bun:test";
import { submitProfileBasics } from "../lib/onboarding";

test("profile basics sends the server contract and returns errors without requiring storage", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = (async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json({ success: false, error: "Please retry" }, { status: 400 });
  });
  try {
    const payload = { gender: "woman", lookingFor: ["man"], agePreferenceMin: 20, agePreferenceMax: 30 };
    expect(await submitProfileBasics("user", payload)).toEqual({ data: null, error: "Please retry", status: 400 });
    expect(calls[0].url).toBe("/api/onboarding/profile-basics");
    expect(JSON.parse(calls[0].init.body)).toEqual(payload);
  } finally { globalThis.fetch = originalFetch; }
});
