import { test, expect } from "bun:test";
import { getMatches } from "../lib/matchesApi";
import { newerPreview } from "../lib/matchRecovery";
test("newer live previews survive stale HTTP results and equal timestamps use stable IDs", () => {
  const old = {
      id: "a",
      content: "old",
      senderUserId: "other",
      createdAt: "2026-01-01T00:00:00Z",
    },
    live = { ...old, id: "c", content: "live" };
  expect(newerPreview(live, old)).toEqual(live);
  expect(newerPreview(old, live)).toEqual(live);
  expect(
    newerPreview(live, { ...old, createdAt: "2025-01-01T00:00:00Z" }),
  ).toEqual(live);
});
test("match refresh follows opaque cursors, deduplicates and rejects nonadvancing pagination", async () => {
  const previous = globalThis.fetch;
  const seen = [];
  let broken = false;
  globalThis.fetch = async (input) => {
    const url = new URL(input, "http://localhost");
    seen.push(url);
    return Response.json({
      success: true,
      data: {
        matches: [
          {
            id: url.searchParams.has("cursor") ? "b" : "a",
            status: "active",
            createdAt: "2026-01-01",
            otherParticipant: null,
          },
        ],
        nextCursor:
          url.searchParams.has("cursor") && !broken ? null : "opaque+/=",
      },
    });
  };
  try {
    expect((await getMatches()).matches.map((m) => m.id)).toEqual(["a", "b"]);
    expect(seen[1].searchParams.get("cursor")).toBe("opaque+/=");
    broken = true;
    await expect(getMatches()).rejects.toThrow("pagination");
  } finally {
    globalThis.fetch = previous;
  }
});
