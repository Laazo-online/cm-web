import { expect, test } from "bun:test";
import {
  validWeeklyStatus,
  validWeeklyAnswer,
  canAnswerWeek,
} from "../lib/weeklyEventContracts";
import { WeeklyEventOwner } from "../lib/weeklyEventOwner";
const W = "11111111-1111-4111-8111-111111111111",
  M = "22222222-2222-4222-8222-222222222222";
const now = Date.now(),
  week = {
    id: W,
    theme: "A thoughtful week",
    opensAt: new Date(now - 3600000).toISOString(),
    closesAt: new Date(now + 3600000).toISOString(),
    revealAt: new Date(now + 7200000).toISOString(),
  };
const questions = Array.from({ length: 5 }, (_, i) => ({
  id: `0000000${i}-1111-4111-8111-111111111111`,
  prompt: "Question " + (i + 1),
  optionA: "First",
  optionB: "Second",
  position: i + 1,
  userChoice: null,
}));
const status = (count = 0, extra = {}) => ({
  state:
    count === 0
      ? "not_started"
      : count === 5
        ? "awaiting_reveal"
        : "in_progress",
  week,
  questions: questions.map((q, i) => ({
    ...q,
    userChoice: i < count ? "a" : null,
  })),
  answeredCount: count,
  matchId: null,
  ...extra,
});
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
function fixture(extra = {}) {
  let live = status(),
    clock = now,
    n = 0,
    current = true;
  const calls = { reads: 0, writes: 0 },
    timers = new Map();
  const owner = new WeeklyEventOwner({
    read: async () => {
      calls.reads++;
      return live;
    },
    write: async (_week, id, choice) => {
      calls.writes++;
      live = {
        ...live,
        questions: live.questions.map((q) =>
          q.id === id ? { ...q, userChoice: choice } : q,
        ),
      };
      live.answeredCount = live.questions.filter((q) => q.userChoice).length;
      live.state = live.answeredCount === 5 ? "awaiting_reveal" : "in_progress";
      return live;
    },
    matches: async () => [],
    now: () => clock,
    schedule: (fn, delay) => {
      timers.set(++n, { fn, delay });
      return n;
    },
    cancel: (id) => timers.delete(id),
    ...extra,
  });
  const stop = owner.start(() => current);
  return {
    owner,
    stop,
    calls,
    timers,
    set: (value) => (live = value),
    advance: (ms) => (clock += ms),
    change: () => (current = false),
  };
}
test("weekly status validates all supported states and rejects incoherent private answer/result shapes", () => {
  for (const value of [
    status(),
    status(2),
    status(5),
    status(5, { state: "matched", matchId: M }),
    status(5, { state: "no_match" }),
    status(2, { state: "missed" }),
    status(0, {
      state: "has_active_event_match",
      questions: [],
      answeredCount: 0,
    }),
    {
      state: "none",
      week: null,
      questions: [],
      answeredCount: 0,
      matchId: null,
    },
    {
      state: "not_eligible",
      week: null,
      questions: [],
      answeredCount: 0,
      matchId: null,
    },
  ])
    expect(validWeeklyStatus(value)).toBe(true);
  for (const value of [
    status(0, { answeredCount: 1 }),
    status(0, { state: "matched", matchId: M }),
    status(0, { matchId: "bad" }),
    status(0, { questions: [questions[0], questions[0]] }),
    status(0, { questions: [{ ...questions[0], userChoice: "c" }] }),
    status(0, { week: { ...week, revealAt: week.opensAt } }),
    status(0, { state: "not_eligible" }),
  ])
    expect(validWeeklyStatus(value)).toBe(false);
  expect(validWeeklyAnswer({ questionId: questions[0].id, choice: "a" })).toBe(
    true,
  );
  expect(
    validWeeklyAnswer({ questionId: questions[0].id, choice: "a", extra: 1 }),
  ).toBe(false);
  expect(canAnswerWeek(status(), now + 3600000)).toBe(false);
});
test("question order/resume follows actual unanswered IDs rather than answered count or array index", async () => {
  const live = status(0, {
    state: "in_progress",
    questions: [...questions].reverse().map((q) => ({
      ...q,
      userChoice: q.id === questions[2].id ? "b" : null,
    })),
    answeredCount: 1,
  });
  const f = fixture({ read: async () => live });
  await f.owner.refresh();
  expect(f.owner.snapshot().data.questions[0].id).toBe(questions[0].id);
  expect(
    f.owner.snapshot().data.questions.find((q) => q.userChoice === null).id,
  ).toBe(questions[0].id);
  f.stop();
});
test("same-frame answer clicks are single-flight and readback failure preserves a confirmed answer", async () => {
  const wait = deferred();
  let writes = 0,
    fail = false;
  const ack = status(1);
  const f = fixture({
    read: async () => {
      if (fail) throw Error("readback unavailable");
      return status();
    },
    write: async () => {
      writes++;
      await wait.promise;
      return ack;
    },
  });
  await f.owner.refresh();
  const one = f.owner.answer(questions[0].id, "a");
  await f.owner.answer(questions[0].id, "b");
  expect(writes).toBe(1);
  fail = true;
  wait.resolve();
  await one;
  expect(f.owner.snapshot().action.kind).toBe("saved");
  expect(f.owner.snapshot().data.questions[0].userChoice).toBe("a");
  expect(f.owner.snapshot().error).toContain("readback");
  f.stop();
});
test("lost response is reconciled by the exact own choice only after explicit status verification", async () => {
  let committed = false,
    writes = 0;
  const f = fixture({
    read: async () => (committed ? status(1) : status()),
    write: async () => {
      writes++;
      committed = true;
      throw Object.assign(Error("lost"), { uncertain: true });
    },
  });
  await f.owner.refresh();
  await f.owner.answer(questions[0].id, "a");
  expect(f.owner.snapshot().action.kind).toBe("uncertain");
  await f.owner.refresh(false);
  expect(f.owner.snapshot().action.kind).toBe("uncertain");
  await f.owner.answer(questions[1].id, "a");
  expect(writes).toBe(1);
  await f.owner.refresh();
  expect(f.owner.snapshot().action.kind).toBe("saved");
  expect(writes).toBe(1);
  f.stop();
});
test("an uncertain unanswered choice needs explicit verification before deliberately retrying that same question", async () => {
  let writes = 0;
  const f = fixture({
    write: async () => {
      writes++;
      throw Object.assign(Error("lost"), { uncertain: true });
    },
  });
  await f.owner.refresh();
  await f.owner.answer(questions[0].id, "a");
  await f.owner.refresh(false);
  expect(f.owner.snapshot().retryAllowed).toBe(false);
  await f.owner.refresh();
  expect(f.owner.snapshot().retryAllowed).toBe(true);
  await f.owner.answer(questions[0].id, "b");
  expect(writes).toBe(1);
  await f.owner.answer(questions[0].id, "a");
  expect(writes).toBe(2);
  f.stop();
});
test("wrong choice, missing question or different-week acknowledgments remain unconfirmed", async () => {
  for (const ack of [
    status(1, {
      questions: status(1).questions.map((q, i) =>
        i === 0 ? { ...q, userChoice: "b" } : q,
      ),
    }),
    status(0, {
      state: "has_active_event_match",
      questions: [],
      answeredCount: 0,
    }),
    status(1, { week: { ...week, id: M } }),
  ]) {
    const f = fixture({ write: async () => ack });
    await f.owner.refresh();
    await f.owner.answer(questions[0].id, "a");
    expect(f.owner.snapshot().action.kind).toBe("uncertain");
    f.stop();
  }
});
test("authoritative alternate answers and new weeks never overwrite or replay an uncertain intention", async () => {
  const f = fixture({
    write: async () => {
      throw Object.assign(Error("lost"), { uncertain: true });
    },
  });
  await f.owner.refresh();
  await f.owner.answer(questions[0].id, "a");
  f.set(
    status(1, {
      questions: status(1).questions.map((q, i) =>
        i === 0 ? { ...q, userChoice: "b" } : q,
      ),
    }),
  );
  await f.owner.refresh();
  expect(f.owner.snapshot().action.kind).toBe("changed");
  expect(f.owner.snapshot().data.questions[0].userChoice).toBe("b");
  f.stop();
});
test("old status reads cannot roll back an acknowledged choice", async () => {
  const old = deferred();
  let reads = 0;
  const f = fixture({
    read: async () =>
      ++reads === 1 ? status() : reads === 2 ? old.promise : status(1),
    write: async () => status(1),
  });
  await f.owner.refresh();
  const read = f.owner.refresh(),
    write = f.owner.answer(questions[0].id, "a");
  old.resolve(status());
  await read;
  await write;
  expect(f.owner.snapshot().data.answeredCount).toBe(1);
  f.stop();
});
test("closure conflicts refresh actual state, and local time never grants a transition or a write", async () => {
  const f = fixture({
    write: async () => {
      f.set(status(0, { state: "missed" }));
      throw Object.assign(Error("Questions closed"), {
        status: 409,
        uncertain: false,
      });
    },
  });
  await f.owner.refresh();
  await f.owner.answer(questions[0].id, "a");
  expect(f.owner.snapshot().data.state).toBe("missed");
  expect(f.owner.snapshot().action.kind).toBe("failed");
  f.stop();
  const x = fixture();
  await x.owner.refresh();
  x.advance(3600000);
  await x.owner.answer(questions[0].id, "a");
  expect(x.calls.writes).toBe(0);
  x.stop();
});
test("authorization loss, disposal and new-account lifetimes discard private late work", async () => {
  let forbidden = false;
  const f = fixture({
    read: async () => {
      if (forbidden) throw Object.assign(Error("Unavailable"), { status: 403 });
      return status(1);
    },
  });
  await f.owner.refresh();
  forbidden = true;
  await f.owner.refresh();
  expect(f.owner.snapshot().data).toBeNull();
  expect(f.owner.snapshot().results).toHaveLength(0);
  f.stop();
  const wait = deferred(),
    x = fixture({ read: () => wait.promise });
  const read = x.owner.refresh();
  x.stop();
  wait.resolve(status(2));
  await read;
  expect(x.owner.snapshot().data).toBeNull();
});

test("event result lookup never trusts a historical match ID and discards late results after eligibility changes", async () => {
  const wait = deferred();
  const f = fixture({ resultsEnabled: true, matches: () => wait.promise });
  f.set(status(5, { state: "matched", matchId: M }));
  await f.owner.refresh();
  expect(f.owner.snapshot().resultsVerified).toBe(false);
  f.set({
    state: "not_eligible",
    week: null,
    questions: [],
    answeredCount: 0,
    matchId: null,
  });
  await f.owner.refresh();
  wait.resolve([{ id: M, displayHandle: "old partner" }]);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(f.owner.snapshot().results).toHaveLength(0);
  expect(f.owner.snapshot().data.state).toBe("not_eligible");
  f.stop();
});

test("event match authorization failure clears private answers and gives visible recovery", async () => {
  const f = fixture({
    resultsEnabled: true,
    matches: async () => {
      throw Object.assign(Error("Account unavailable"), { status: 403 });
    },
  });
  f.set(status(5, { state: "matched", matchId: M }));
  await f.owner.refresh();
  await f.owner.refreshResults();
  expect(f.owner.snapshot().data).toBeNull();
  expect(f.owner.snapshot().error).toBe("Account unavailable");
  expect(f.owner.snapshot().restricted).toBe(true);
  f.stop();
});

test("close/reveal timers invalidate HTTP once and never invent a result", async () => {
  const f = fixture();
  await f.owner.refresh();
  const scheduled = [...f.timers.values()][0];
  expect(scheduled.delay).toBe(3600025);
  f.advance(3600030);
  scheduled.fn();
  await f.owner.refresh(false);
  expect(f.calls.reads).toBeGreaterThan(1);
  expect(f.owner.snapshot().data.state).toBe("not_started");
  expect(canAnswerWeek(f.owner.snapshot().data, now + 3600030)).toBe(false);
  f.stop();
  expect(f.timers.size).toBeLessThanOrEqual(1);
});
