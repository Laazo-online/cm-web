import { expect, test } from "bun:test";
import { getReadState, markRead, clearMatchRead } from "../lib/readState";
test("Friends unread timestamps are isolated from Dating and other accounts, monotonic and usable without storage", () => {
  const previous = globalThis.window,
    values = new Map(),
    events = [];
  let blocked = false;
  globalThis.window = {
    localStorage: {
      getItem: (k) => {
        if (blocked) throw Error("disabled");
        return values.get(k) ?? null;
      },
      setItem: (k, v) => {
        if (blocked) throw Error("disabled");
        values.set(k, v);
      },
    },
    dispatchEvent: (e) => events.push(e),
  };
  try {
    const subject = "friends-read-fixture",
      id = "same-id";
    markRead(subject, id, "2026-12-02T00:00:00Z");
    expect(getReadState(subject, "friends")).toEqual({});
    markRead(subject, id, "2026-12-02T01:00:00Z", "friends");
    markRead(subject, id, "2026-12-02T00:30:00Z", "friends");
    expect(getReadState(subject)[id]).toBe("2026-12-02T00:00:00Z");
    expect(getReadState(subject, "friends")[id]).toBe("2026-12-02T01:00:00Z");
    expect(getReadState("other-friends-read-fixture", "friends")).toEqual({});
    expect(events.at(-1).detail.scope).toBe("friends");
    blocked = true;
    markRead(subject, id, "2026-12-02T02:00:00Z", "friends");
    expect(getReadState(subject, "friends")[id]).toBe("2026-12-02T02:00:00Z");
    clearMatchRead(subject, id, "friends");
    expect(getReadState(subject, "friends")).toEqual({});
    expect(getReadState(subject)[id]).toBe("2026-12-02T00:00:00Z");
  } finally {
    globalThis.window = previous;
  }
});
