import { afterEach, expect, test } from "bun:test";
import {
  sendFriendRequest,
  FriendsApiError,
  changeFriendship,
} from "../lib/friendsApi";
const old = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = old;
});
const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  R = "11111111-1111-4111-8111-111111111111";
test("sender contract trims the opener, pins its initiating subject and validates the requested recipient", async () => {
  let calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return Response.json({
      success: true,
      data: {
        id: R,
        recipientId: B,
        status: "pending",
        createdAt: new Date().toISOString(),
      },
    });
  };
  expect((await sendFriendRequest(A, B, "  hello  ")).id).toBe(R);
  expect(calls[0].url).toBe("/api/cm/friend-matches");
  expect(calls[0].init.headers["x-friends-subject"]).toBe(A);
  expect(JSON.parse(calls[0].init.body)).toEqual({
    recipientId: B,
    messageText: "hello",
  });
  for (const [recipient, text] of [
    [A, "hello"],
    [B, " "],
    ["bad-id", "hello"],
  ])
    await expect(sendFriendRequest(A, recipient, text)).rejects.toMatchObject({
      status: 400,
    });
  expect(calls).toHaveLength(1);
  const allowed = Array(100).fill("weekend").join(" \n\t");
  await expect(sendFriendRequest(A, B, `${allowed} extra`)).rejects.toMatchObject({
    status: 400,
    code: "MESSAGE_TOO_LONG",
    message: "Your opening message must be 100 words or fewer.",
  });
  expect(calls).toHaveLength(1);
  expect((await sendFriendRequest(A, B, allowed)).id).toBe(R);
  expect(JSON.parse(calls[1].init.body).messageText).toBe(allowed);
  globalThis.fetch = async () =>
    Response.json({
      success: true,
      data: {
        id: R,
        recipientId: A,
        status: "pending",
        createdAt: new Date().toISOString(),
      },
    });
  await expect(sendFriendRequest(A, B, "hello")).rejects.toMatchObject({
    status: 502,
    uncertain: true,
  });
});
test("daily cap and safe conflicts survive the client without automatic mutation replay", async () => {
  let writes = 0;
  globalThis.fetch = async () => {
    writes++;
    return Response.json(
      {
        success: false,
        error: "Already requested",
        code: "ALREADY_REQUESTED",
        details: { action: "view_request", friendMatchId: R, extra: "discard" },
      },
      { status: 409 },
    );
  };
  await expect(sendFriendRequest(A, B, "hello")).rejects.toMatchObject({
    status: 409,
    code: "ALREADY_REQUESTED",
    details: { action: "view_request", friendMatchId: R },
    uncertain: false,
  });
  expect(writes).toBe(1);
  globalThis.fetch = async () =>
    Response.json(
      { success: false, error: "cap", code: "DAILY_CAP_REACHED" },
      { status: 429 },
    );
  await expect(sendFriendRequest(A, B, "hello")).rejects.toMatchObject({
    status: 429,
    code: "DAILY_CAP_REACHED",
  });
  globalThis.fetch = async () => {
    throw Error("network");
  };
  await expect(changeFriendship(A, R, "accept")).rejects.toBeInstanceOf(
    FriendsApiError,
  );
  await expect(changeFriendship(A, R, "accept")).rejects.toMatchObject({
    uncertain: true,
  });
});
