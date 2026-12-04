import { authGeneration, sessionJson } from "./authLifecycle";
import {
  validWeeklyStatus,
  validWeeklyAnswer,
  type WeeklyStatus,
  type WeeklyMatch,
} from "./weeklyEventContracts";
import { isFriendId } from "./friendsContracts";
export class WeeklyApiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
  get uncertain() {
    return this.status === 0 || this.status >= 500 || this.status === 408;
  }
}
async function request(
  subject: string,
  path: string,
  body?: unknown,
  weekId?: string,
) {
  try {
    const { response, json } = await sessionJson("/api/cm/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        "content-type": "application/json",
        "x-event-subject": subject,
        ...(weekId ? { "x-event-week": weekId } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok || json?.success !== true)
      throw new WeeklyApiError(
        typeof json?.error === "string"
          ? json.error
          : "Could not verify the weekly event response.",
        response.ok ? 502 : response.status,
      );
    return json.data as unknown;
  } catch (e) {
    if (e instanceof WeeklyApiError) throw e;
    throw new WeeklyApiError(
      "The weekly event request could not be confirmed. Refresh before retrying.",
    );
  }
}
const reads = new Map<string, Promise<WeeklyStatus>>(),
  writes = new Map<string, Promise<unknown>>();
export function getWeeklyStatus(subject: string) {
  const key = `${subject}:${authGeneration()}`;
  const pending = reads.get(key);
  if (pending) return pending;
  const run = request(subject, "event-week/current").then((value) => {
    if (!validWeeklyStatus(value))
      throw new WeeklyApiError(
        "Could not verify weekly event status. Please refresh.",
        502,
      );
    return value;
  });
  reads.set(key, run);
  const clear = () => {
    if (reads.get(key) === run) reads.delete(key);
  };
  void run.then(clear, clear);
  return run;
}
export async function submitWeeklyAnswer(
  subject: string,
  weekId: string,
  questionId: string,
  choice: "a" | "b",
) {
  if (!isFriendId(weekId) || !validWeeklyAnswer({ questionId, choice }))
    throw new WeeklyApiError("Choose a valid event answer.", 400);
  const key = `${subject}:${authGeneration()}`;
  if (writes.has(key))
    throw new WeeklyApiError(
      "An answer is still being confirmed. Refresh status after it finishes.",
      409,
    );
  // A status flight begun before this write cannot serve its readback.
  reads.delete(key);
  const run = request(
    subject,
    "event-week/answers",
    { questionId, choice },
    weekId,
  );
  writes.set(key, run);
  try {
    return await run;
  } finally {
    reads.delete(key);
    if (writes.get(key) === run) writes.delete(key);
  }
}
export async function getWeeklyMatches(
  subject: string,
): Promise<WeeklyMatch[]> {
  let cursor: string | null = null;
  const cursors = new Set<string>(),
    matches = new Map<string, WeeklyMatch>();
  do {
    const query = new URLSearchParams({ status: "active", limit: "50" });
    if (cursor) query.set("cursor", cursor);
    const value = (await request(subject, "matches?" + query)) as {
      matches?: {
        id?: unknown;
        status?: unknown;
        source?: unknown;
        otherParticipant?: { displayHandle?: unknown } | null;
      }[];
      nextCursor?: unknown;
    } | null;
    if (
      !value ||
      !Array.isArray(value.matches) ||
      !value.matches.every(
        (m) =>
          m &&
          typeof m.id === "string" &&
          m.status === "active" &&
          (m.source === undefined ||
            m.source === "standard" ||
            m.source === "event"),
      ) ||
      (value.nextCursor != null &&
        (typeof value.nextCursor !== "string" || !value.nextCursor))
    )
      throw new WeeklyApiError("Could not verify active event matches.", 502);
    for (const m of value.matches)
      if (m.source === "event") {
        if (
          !isFriendId(m.id) ||
          (m.otherParticipant != null &&
            !(
              m.otherParticipant.displayHandle === null ||
              typeof m.otherParticipant.displayHandle === "string"
            ))
        )
          throw new WeeklyApiError("Could not verify the event match.", 502);
        matches.set(m.id, {
          id: m.id,
          displayHandle:
            (m.otherParticipant?.displayHandle as string | null) ?? null,
        });
      }
    cursor = (value.nextCursor as string | null | undefined) ?? null;
    if (cursor) {
      if (cursors.has(cursor) || cursors.size >= 100)
        throw new WeeklyApiError(
          "Could not complete event match pagination.",
          502,
        );
      cursors.add(cursor);
    }
  } while (cursor);
  return [...matches.values()];
}
