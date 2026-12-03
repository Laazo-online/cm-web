import type { ChatSocket } from "./chatRecovery";
import { validFriendMessage } from "./friendChatApi";
import { isFriendId } from "./friendsContracts";
const rooms = new WeakMap<ChatSocket, Map<string, number>>();
export function retainFriendRoom(socket: ChatSocket, id: string) {
  let counts = rooms.get(socket);
  if (!counts) {
    counts = new Map();
    rooms.set(socket, counts);
  }
  counts.set(id, (counts.get(id) ?? 0) + 1);
  let released = false;
  return {
    join: () => {
      if (!released && socket.connected)
        socket.emit("friend_room:join", { friendMatchId: id });
    },
    release: () => {
      if (released) return;
      released = true;
      const n = (counts!.get(id) ?? 1) - 1;
      if (n) counts!.set(id, n);
      else {
        counts!.delete(id);
        if (socket.connected)
          socket.emit("friend_room:leave", { friendMatchId: id });
      }
    },
  };
}
type Listener = (...args: unknown[]) => void;
const names: Record<string, string> = {
  "room:joined": "friend_room:joined",
  "room:error": "friend_room:error",
  "message:new": "friend_message:new",
  "message:sent": "friend_message:sent",
  "message:error": "friend_message:error",
  "typing:start": "friend_typing:start",
  "typing:stop": "friend_typing:stop",
  "match:ended": "friend_match:updated",
};
/** Translate only this Friends thread; never put Dating keys/events on the wire. */
export class FriendSocketAdapter implements ChatSocket {
  private handlers = new Map<Listener, (() => void)[]>();
  private lease?: ReturnType<typeof retainFriendRoom>;
  constructor(
    private socket: ChatSocket,
    private id: string,
    private subject: string,
  ) {}
  get connected() {
    return this.socket.connected;
  }
  on(event: string, listener: Listener) {
    const clean: (() => void)[] = [];
    const listen = (name: string, fn: Listener) => {
      this.socket.on(name, fn);
      clean.push(() => this.socket.off(name, fn));
    };
    listen(names[event] ?? event, (raw) => {
      if (["connect", "disconnect", "connect_error"].includes(event)) {
        listener(raw);
        return;
      }
      if (!raw || typeof raw !== "object") return;
      const p = raw as Record<string, unknown>;
      if (
        [
          "room:joined",
          "room:error",
          "typing:start",
          "typing:stop",
          "match:ended",
        ].includes(event)
      ) {
        if (p.friendMatchId !== this.id) return;
        if (
          ["typing:start", "typing:stop"].includes(event) &&
          !isFriendId(p.userId)
        )
          return;
        if (
          event === "match:ended" &&
          !["ended", "blocked", "expired", "rejected"].includes(
            String(p.status),
          )
        )
          return;
        listener({ ...p, matchId: this.id });
        return;
      }
      if (event === "message:new") {
        if (validFriendMessage(p, this.id))
          listener({ ...p, matchId: this.id });
        return;
      }
      if (event === "message:error") {
        if (typeof p.code !== "string" || typeof p.message !== "string") return;
        listener({
          ...p,
          code:
            p.code === "FRIEND_MATCH_NOT_ACTIVE" ? "MATCH_NOT_ACTIVE" : p.code,
        });
        return;
      }
      if (
        event === "message:sent" &&
        isFriendId(p.messageId) &&
        typeof p.clientMessageId === "string" &&
        (p.createdAt === undefined ||
          (typeof p.createdAt === "string" &&
            Number.isFinite(Date.parse(p.createdAt))))
      )
        listener(p);
    });
    if (event === "message:sent")
      listen("friend_message:new", (raw) => {
        if (
          validFriendMessage(raw, this.id) &&
          raw.senderUserId === this.subject &&
          raw.clientMessageId
        )
          listener({
            clientMessageId: raw.clientMessageId,
            messageId: raw.id,
            createdAt: raw.createdAt,
          });
      });
    if (event === "match:ended")
      listen("friend_room:error", (raw) => {
        const p = raw as { friendMatchId?: unknown; code?: unknown } | null;
        if (
          p?.friendMatchId === this.id &&
          [
            "FRIEND_MATCH_NOT_ACTIVE",
            "FRIEND_MATCH_NOT_FOUND",
            "NOT_FRIEND_MATCH_MEMBER",
          ].includes(String(p.code))
        )
          listener({ matchId: this.id });
      });
    this.handlers.set(listener, clean);
  }
  off(_event: string, listener: Listener) {
    for (const stop of this.handlers.get(listener) ?? []) stop();
    this.handlers.delete(listener);
  }
  emit(event: string, payload: unknown) {
    const p = payload as Record<string, unknown>;
    if (event === "room:join") {
      this.lease ??= retainFriendRoom(this.socket, this.id);
      this.lease.join();
    } else if (event === "message")
      this.socket.emit("friend_message", {
        friendMatchId: this.id,
        clientMessageId: p.clientMessageId,
        content: p.content,
      });
    else if (["typing:start", "typing:stop"].includes(event))
      this.socket.emit("friend_" + event, { friendMatchId: this.id });
  }
  dispose() {
    for (const cleanup of this.handlers.values())
      for (const stop of cleanup) stop();
    this.handlers.clear();
    this.lease?.release();
    this.lease = undefined;
  }
}
