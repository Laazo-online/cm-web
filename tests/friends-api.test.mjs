import { afterEach, expect, test } from "bun:test";
import { getFriendsQuestions, startMode, submitFriendsAnswers } from "../lib/onboarding";
const original = globalThis.fetch;
afterEach(() => { globalThis.fetch = original; });
test("Friends calls pin subject and submit exactly three trimmed answers", async () => {
  let seen; globalThis.fetch = async (url, init) => { if (url === "/api/cm/users/me") return Response.json({success:true,data:{id:"user",status:"active"}}); seen = {url,init}; return Response.json({success:true,data:url.endsWith("questions") ? {questions:[{key:"a",text:"A"},{key:"b",text:"B"},{key:"c",text:"C"}]} : {status:url.endsWith("start") ? "started" : "completed"}}); };
  expect((await getFriendsQuestions("user")).error).toBeNull(); expect(seen.init.headers["x-onboarding-subject"]).toBe("user");
  expect((await startMode("user", "friends")).error).toBeNull(); expect(seen.url).toBe("/api/onboarding/friends/start");
  expect((await submitFriendsAnswers("user", [{questionKey:"a",answerText:" A "},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}])).error).toBeNull();
  expect(JSON.parse(seen.init.body)).toEqual({answers:[{questionKey:"a",answerText:"A"},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}]});
  expect((await submitFriendsAnswers("user", [{questionKey:"a",answerText:" "},{questionKey:"a",answerText:"B"},{questionKey:"c",answerText:"C"}])).error).toBeTruthy();
});

test("restricted accounts cannot start or submit Friends answers", async () => {
  let calls=[];
  globalThis.fetch = async (url) => { calls.push(url); return Response.json({success:true,data:{id:"user",status:"suspended"}}); };
  expect((await startMode("user", "friends")).error).toContain("unavailable");
  expect((await submitFriendsAnswers("user", [{questionKey:"a",answerText:"A"},{questionKey:"b",answerText:"B"},{questionKey:"c",answerText:"C"}])).error).toContain("unavailable");
  expect(calls).toEqual(["/api/cm/users/me", "/api/cm/users/me"]);
});
