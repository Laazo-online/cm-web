import { isFriendId } from "./friendsContracts";
export interface NotificationTarget {
  type: string;
  path: string;
  entry: string;
  key: string;
}
export interface ActivityHint extends NotificationTarget {
  label: string;
}
export interface ActivityRow extends ActivityHint {
  at: number;
}
export function notificationTarget(
  query: URLSearchParams,
  recovery = false,
): NotificationTarget | null {
  if (
    recovery &&
    query.getAll("__cm_retry").length === 1 &&
    query.get("__cm_retry") === "1"
  ) {
    query = new URLSearchParams(query);
    query.delete("__cm_retry");
  }
  const type = query.get("type");
  if (!type || query.getAll("type").length !== 1) return null;
  const dating = ["match", "message", "event_match"].includes(type),
    friend = ["friend_message", "friend_match_accepted"].includes(type);
  const request = type === "friend_request";
  const key = dating ? "matchId" : friend || request ? "friendMatchId" : null;
  if (
    !key &&
    !["friend_request", "explore_rotation", "event_no_match"].includes(type)
  )
    return null;
  if ([...query.keys()].some((k) => k !== "type" && k !== key)) return null;
  const id = key ? query.get(key) : null;
  if (
    key &&
    !(request && id === null) &&
    (query.getAll(key).length !== 1 || !isFriendId(id))
  )
    return null;
  const canonical = new URLSearchParams({ type });
  if (key && id) canonical.set(key, id);
  const path = dating
    ? `/matches/${id}`
    : friend
      ? `/friends/${id}`
      : type === "friend_request"
        ? "/friends"
        : type === "explore_rotation"
          ? "/explore"
          : "/weekly-event";
  return {
    type,
    path,
    entry: `/notifications/open?${canonical}`,
    key: `${type}:${id ?? "list"}`,
  };
}
export function notificationEntry(raw: unknown): string | null {
  if (
    typeof raw !== "string" ||
    !raw.startsWith("/notifications/open?") ||
    /[\\\x00-\x20\x7f#]/.test(raw)
  )
    return null;
  try {
    const url = new URL(raw, "https://internal.invalid");
    if (
      url.origin !== "https://internal.invalid" ||
      url.pathname !== "/notifications/open"
    )
      return null;
    return notificationTarget(url.searchParams)?.entry ?? null;
  } catch {
    return null;
  }
}
export function notificationFromEvent(
  event: string,
  raw: unknown,
  subject: string,
  pathname: string,
): ActivityHint | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;
  let type: string,
    idKey: string | null = null,
    id: unknown,
    label: string;
  switch (event) {
    case "match:found":
      type = "match";
      idKey = "matchId";
      id = p.matchId;
      label = "New Dating match";
      break;
    case "event:match_found":
      if (!isFriendId(p.eventWeekId)) return null;
      type = "event_match";
      idKey = "matchId";
      id = p.matchId;
      label = "Weekly event result";
      break;
    case "event:no_match":
      if (!isFriendId(p.eventWeekId)) return null;
      type = "event_no_match";
      label = p.outcome==="missed" ? "Weekly event questions unfinished" : "Weekly event result";
      break;
    case "friend_request:received":
      if (
        !isFriendId(p.friendMatchId) ||
        !isFriendId(p.senderId) ||
        p.senderId === subject
      )
        return null;
      type = "friend_request";
      idKey = "friendMatchId";
      id = p.friendMatchId;
      label = "New friend request";
      break;
    case "friend_match:updated":
      if (
        p.status !== "accepted" ||
        !isFriendId(p.actorUserId) ||
        p.actorUserId === subject
      )
        return null;
      type = "friend_match_accepted";
      idKey = "friendMatchId";
      id = p.friendMatchId;
      label = "Friend request accepted";
      break;
    case "message:new":
    case "friend_message:new":
      if (
        !isFriendId(p.senderUserId) ||
        p.senderUserId === subject ||
        typeof p.id !== "string" ||
        !p.id ||
        typeof p.createdAt !== "string" ||
        !Number.isFinite(Date.parse(p.createdAt))
      )
        return null;
      type = event === "message:new" ? "message" : "friend_message";
      idKey = event === "message:new" ? "matchId" : "friendMatchId";
      id = p[idKey];
      label =
        event === "message:new" ? "New Dating message" : "New Friends message";
      break;
    default:
      return null;
  }
  if (idKey && !isFriendId(id)) return null;
  const query = new URLSearchParams({ type });
  if (idKey) query.set(idKey, id as string);
  const target = notificationTarget(query);
  return target && target.path !== pathname
    ? {
        ...target,
        label,
        ...(event === "friend_request:received"
          ? { key: `friend_request:${p.friendMatchId}` }
          : {}),
      }
    : null;
}
export class ActivityStore {
  private rows: ActivityRow[] = [];
  private listeners = new Set<() => void>();
  constructor(private now = () => Date.now()) {}
  snapshot = () => this.rows;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private set(rows: ActivityRow[]) {
    this.rows = rows;
    for (const fn of this.listeners) fn();
  }
  add(hint: ActivityHint) {
    this.set(
      [
        {
          type: hint.type,
          path: hint.path,
          entry: hint.entry,
          key: hint.key,
          label: hint.label,
          at: this.now(),
        },
        ...this.rows.filter(
          (r) => r.key !== hint.key && this.now() - r.at < 3600000,
        ),
      ].slice(0, 8),
    );
  }
  prune() {
    const rows = this.rows.filter((r) => this.now() - r.at < 3600000);
    if (rows.length !== this.rows.length) this.set(rows);
  }
  remove(key: string) {
    this.set(this.rows.filter((r) => r.key !== key));
  }
  removePath(path: string) {
    if (this.rows.some((r) => r.path === path))
      this.set(this.rows.filter((r) => r.path !== path));
  }
  clear() {
    if (this.rows.length) this.set([]);
  }
}
let scope: {
  subject: string;
  generation: number;
  store: ActivityStore;
} | null = null;
export function activityStore(subject: string, generation: number) {
  if (!scope || scope.subject !== subject || scope.generation !== generation) {
    scope?.store.clear();
    scope = { subject, generation, store: new ActivityStore() };
  }
  return scope.store;
}
export function clearActivityData() {
  scope?.store.clear();
  scope = null;
}
