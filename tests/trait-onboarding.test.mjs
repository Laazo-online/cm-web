import { describe, expect, test } from "bun:test";
import { TraitQueue } from "../lib/traitQueue";
import { resolveOnboardingRoute, validTraitCatalog } from "../lib/onboarding";
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const deferred = () => { let resolve; const promise = new Promise(r => resolve = r); return { promise, resolve }; };
const status = (onboardingStep, nextTraitQuestionId, onboardingStatus = "in_progress") => ({ onboardingStep, nextTraitQuestionId, onboardingStatus, profileStatus: "pending", dating: { started: true }, friends: { started: false, completed: false } });
describe("trait onboarding", () => {
  test("status routing preserves earlier, partial, complete and old sessions", () => {
    expect(resolveOnboardingRoute(status("open_answers", null))).toBe("/onboarding/trait-questions");
    expect(resolveOnboardingRoute(status("trait_select", "q2"))).toBe("/onboarding/trait-questions");
    expect(resolveOnboardingRoute(status("trait_select", undefined))).toBe("/onboarding/trait-questions");
    expect(resolveOnboardingRoute(status("trait_select", null))).toBe("/onboarding/photos");
    expect(resolveOnboardingRoute(status("photos", null))).toBe("/onboarding/photos");
    expect(resolveOnboardingRoute(status("trait_select", "q1", "completed"))).toBe("/matches");
  });
  test("catalog requires coherent next ID and valid questions", () => {
    const q = { id: "q", prompt: "Prompt", optionA: "A", optionB: "B", position: 1, percentages: null };
    expect(validTraitCatalog({ questions: [q], nextTraitQuestionId: "q" })).toBe(true);
    expect(validTraitCatalog({ questions: [q], nextTraitQuestionId: "missing" })).toBe(false);
    expect(validTraitCatalog({ questions: [], nextTraitQuestionId: null })).toBe(false);
    expect(validTraitCatalog({ questions: [{ ...q, percentages: { a: 101, b: 0 } }], nextTraitQuestionId: null })).toBe(false);
  });
  test("serial order, one retry, cancellation, exact recovery and drain", async () => {
    const calls = []; let failures = 0;
    const queue = new TraitQueue(async item => { calls.push(item.questionId); if (item.questionId === "q1" && failures++ < 2) return { error: "failed", status: 503 }; return { error: null }; });
    queue.enqueue({ questionId: "q1", choice: "b" }); queue.enqueue({ questionId: "q2", choice: "a" });
    expect(await queue.drain()).toBe(false);
    expect(calls).toEqual(["q1", "q1"]); expect(queue.failure).toMatchObject({ questionId: "q1", choice: "b" });
    queue.retry(); expect(await queue.drain()).toBe(true); expect(calls).toEqual(["q1", "q1", "q1"]);
    queue.enqueue({ questionId: "q2", choice: "a" }); expect(await queue.drain()).toBe(true); expect(calls).toEqual(["q1", "q1", "q1", "q2"]);
  });
  test("does not retry definite 4xx", async () => {
    let calls = 0; const queue = new TraitQueue(async () => { calls++; return { error: "no", status: 400 }; });
    queue.enqueue({ questionId: "q", choice: "a" }); expect(await queue.drain()).toBe(false); expect(calls).toBe(1);
  });
  test("dispose releases drain while request hangs and prevents queued send", async () => {
    const pending = deferred(); let calls = 0; const queue = new TraitQueue(() => { calls++; return pending.promise; });
    queue.enqueue({ questionId: "q1", choice: "a" }); queue.enqueue({ questionId: "q2", choice: "b" });
    const drain = queue.drain(); queue.dispose(); expect(await drain).toBe(false); pending.resolve({ error: null }); await wait(0); expect(calls).toBe(1);
  });
  test("dispose cancels retry timer", async () => {
    let calls = 0; const queue = new TraitQueue(async () => { calls++; return { error: "offline" }; });
    queue.enqueue({ questionId: "q", choice: "a" }); await wait(10); queue.dispose(); await wait(950); expect(calls).toBe(1);
  });
});
