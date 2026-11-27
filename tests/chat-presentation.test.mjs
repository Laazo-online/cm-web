import { test, expect } from "bun:test";
import { formatRowTime, isSameCalendarDay } from "../lib/chatTime";
import { getReadState, markRead, clearMatchRead } from "../lib/readState";
test("future and invalid row dates never become a recent weekday; calendar grouping can use deterministic UTC", () => {
  expect(formatRowTime("invalid")).toBe("");
  expect(
    formatRowTime("2026-02-01T12:00:00Z", new Date("2026-01-01T12:00:00Z")),
  ).not.toMatch(/^(Sun|Mon|Tue|Wed|Thu|Fri|Sat)$/);
  expect(
    isSameCalendarDay("2026-01-01T23:30:00Z", "2026-01-02T00:30:00Z", false),
  ).toBe(false);
});
test("read state validates storage and stays monotonic even when local storage is unavailable", () => {
  const previous = globalThis.window;
  let stored = '{"a":"invalid","b":55}',
    blocked = false;
  const events = [];
  globalThis.window = {
    localStorage: {
      getItem() {
        if (blocked) throw Error("disabled");
        return stored;
      },
      setItem(k, v) {
        if (blocked) throw Error("disabled");
        stored = v;
      },
    },
    dispatchEvent: (e) => events.push(e),
  };
  try {
    expect(getReadState("test-user")).toEqual({});
    markRead("test-user", "match", "2026-01-02T00:00:00Z");
    markRead("test-user", "match", "2026-01-01T00:00:00Z");
    expect(getReadState("test-user").match).toBe("2026-01-02T00:00:00Z");
    blocked = true;
    markRead("test-user", "match", "2026-01-03T00:00:00Z");
    expect(getReadState("test-user").match).toBe("2026-01-03T00:00:00Z");
    expect(events.length).toBe(2);
    clearMatchRead("test-user", "match");
    expect(getReadState("test-user")).toEqual({});
  } finally {
    globalThis.window = previous;
  }
});
