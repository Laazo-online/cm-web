import type { Message, MessagePage } from "./chatApi";

export interface ChatMessage extends Message {
  status: "sent" | "sending" | "error" | "unconfirmed";
  clientMessageId?: string;
  error?: string;
}
export function validMessage(
  value: unknown,
  matchId: string,
): value is Message {
  if (!value || typeof value !== "object") return false;
  const m = value as Message;
  return (
    typeof m.id === "string" &&
    !!m.id &&
    m.matchId === matchId &&
    typeof m.senderUserId === "string" &&
    !!m.senderUserId &&
    typeof m.content === "string" &&
    typeof m.createdAt === "string" &&
    Number.isFinite(Date.parse(m.createdAt))
  );
}
export function compareMessages(
  a: Pick<Message, "createdAt" | "id">,
  b: Pick<Message, "createdAt" | "id">,
) {
  return (
    Date.parse(a.createdAt) - Date.parse(b.createdAt) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}
export function mergeMessages(
  previous: ChatMessage[],
  incoming: Message[],
): ChatMessage[] {
  const rows = new Map(previous.map((m) => [m.id, m]));
  for (const m of incoming) {
    if (typeof m.clientMessageId === "string" && m.clientMessageId)
      for (const [id, local] of rows)
        if (
          id !== m.id &&
          local.clientMessageId === m.clientMessageId &&
          local.senderUserId === m.senderUserId &&
          local.matchId === m.matchId
        )
          rows.delete(id);
    rows.set(m.id, { ...rows.get(m.id), ...m, status: "sent" });
  }
  return [...rows.values()].sort(compareMessages);
}
export interface ChatSnapshot {
  messages: ChatMessage[];
  nextCursor: string | null;
  loadingOlder: boolean;
  syncing: boolean;
  historyReady: boolean;
  historyError: string | null;
  syncError: string | null;
  connectionError: string | null;
  canSend: boolean;
  otherTyping: boolean;
  ended: boolean;
}
export interface ChatSocket {
  connected: boolean;
  // Socket.IO has event-specific overloads; this port deliberately accepts JSON.
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  off(event: string, listener: (...args: unknown[]) => void): unknown;
  emit(event: string, payload: unknown): unknown;
}
type Timer = ReturnType<typeof setTimeout>;
export interface ChatHistoryPage {
  messages: Message[];
  nextCursor: string | null;
  confirmedThrough?: Pick<Message, "id" | "createdAt"> | null;
}

interface Dependencies {
  onReadError?: (error: unknown) => void;
  rememberPage?: (page: ChatHistoryPage) => void;
  fetchPage: (options: {
    since?: string;
    cursor?: string;
  }) => Promise<MessagePage>;
  schedule?: (fn: () => void, delay: number) => Timer;
  cancel?: (timer: Timer) => void;
}

/** A mounted thread owns its timers and reads; it never owns the shared socket. */
export class ChatController {
  private state: ChatSnapshot;
  private visibleState: ChatSnapshot;
  private awaitingAck = new Set<string>();
  private listeners = new Set<() => void>();
  private socket: ChatSocket | null = null;
  private lifetime = 0;
  private current = () => false;
  private baseline: Pick<Message, "id" | "createdAt"> | null;
  private syncing: Promise<void> | null = null;
  private syncAgain = false;
  private olderFlight = false;
  private historyRevision = 0;
  private liveSerial = 0;
  private liveRows = new Map<string, { serial: number; message: Message }>();
  private sendTimers = new Map<string, Timer>();
  private joinTimer?: Timer;
  private incomingTyping?: Timer;
  private outgoingTyping?: Timer;
  private typingAt = 0;
  private schedule: NonNullable<Dependencies["schedule"]>;
  private cancel: NonNullable<Dependencies["cancel"]>;
  constructor(
    private matchId: string,
    private userId: string,
    initial: ChatHistoryPage & { verified?: boolean; historyReady?: boolean },
    private deps: Dependencies,
  ) {
    const messages = mergeMessages(
      [],
      initial.messages.filter((m) => validMessage(m, matchId)),
    );
    this.baseline = initial.verified === false ? null : initial.confirmedThrough === undefined ? (messages.at(-1) ?? null) : initial.confirmedThrough;
    this.state = {
      messages,
      historyReady: initial.historyReady ?? true,
      nextCursor: initial.nextCursor,
      loadingOlder: false,
      syncing: false,
      historyError: null,
      syncError: null,
      connectionError: null,
      canSend: false,
      otherTyping: false,
      ended: false,
    };
    this.visibleState = this.state;
    this.schedule = deps.schedule ?? ((fn, delay) => setTimeout(fn, delay));
    this.cancel = deps.cancel ?? ((timer) => clearTimeout(timer));
  }
  snapshot = () => this.visibleState;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private update(patch: Partial<ChatSnapshot>) {
    if (patch.messages) {
      const pending = new Set(patch.messages
        .filter(m => m.status === "sending" && m.senderUserId === this.userId)
        .map(m => m.content));
      if (pending.size) {
        const previousIds = new Set(this.state.messages.map(m => m.id));
        // Legacy history and socket echoes can both arrive before the send ack.
        // Keep the original rows so the ack can resolve identical sends by ID.
        this.awaitingAck = new Set(patch.messages.filter(m =>
          m.status === "sent" && !m.clientMessageId && m.senderUserId === this.userId &&
          pending.has(m.content) && (!previousIds.has(m.id) || this.awaitingAck.has(m.id))
        ).map(m => m.id));
      } else {
        this.awaitingAck.clear();
      }
    }
    this.state = { ...this.state, ...patch };
    this.visibleState = this.awaitingAck.size
      ? { ...this.state, messages: this.state.messages.filter(m => !this.awaitingAck.has(m.id)) }
      : this.state;
    for (const listener of this.listeners) listener();
  }
  private rememberHistory() {
    if (!this.deps.rememberPage || !this.state.historyReady || this.state.ended) return;
    const messages = this.state.messages.filter(m => m.status === "sent");
    // Keep the backend's older-page cursor paired with its original window.
    // A long paged-back session can continue from the last bounded snapshot.
    if (messages.length > 200) return;
    this.deps.rememberPage({
      messages,
      nextCursor: this.state.nextCursor,
      confirmedThrough: this.baseline,
    });
  }
  private capture() {
    const lifetime = this.lifetime;
    return () => lifetime === this.lifetime && this.current();
  }
  private page(page: MessagePage) {
    if (
      !page ||
      !Array.isArray(page.messages) ||
      !page.messages.every((m) => validMessage(m, this.matchId)) ||
      (page.nextCursor != null && typeof page.nextCursor !== "string") ||
      (page.hasMore !== undefined && typeof page.hasMore !== "boolean")
    )
      throw Error("Could not verify message history. Please retry.");
    return page;
  }
  start(socket: ChatSocket, current: () => boolean) {
    const lifetime = ++this.lifetime;
    this.socket = socket;
    this.current = current;
    const alive = this.capture();
    const on = <P>(event: string, fn: (payload: P) => void) => {
      const guarded = (payload: unknown) => {
        if (alive()) fn(payload as P);
      };
      socket.on(event, guarded);
      return () => {
        socket.off(event, guarded);
      };
    };
    const cleanup = [
      on("connect", () => this.join()),
      on("disconnect", () => this.disconnected()),
      on("connect_error", () => this.disconnected()),
      on("room:joined", (p: { matchId: string }) => {
        if (p?.matchId !== this.matchId || this.state.ended) return;
        if (this.joinTimer) this.cancel(this.joinTimer);
        this.joinTimer = undefined;
        this.update({ canSend: true, connectionError: null });
        void this.sync();
      }),
      on("room:error", (p: { matchId?: string; message?: string }) => {
        if (p?.matchId !== this.matchId || this.joinTimer === undefined) return;
        if (this.joinTimer) this.cancel(this.joinTimer);
        this.joinTimer = undefined;
        this.update({
          canSend: false,
          connectionError:
            typeof p.message === "string"
              ? p.message
              : "Could not join this chat. Please reconnect.",
        });
      }),
      on("message:new", (p: Message) => {
        if (!validMessage(p, this.matchId) || this.state.ended) return;
        this.liveRows.set(p.id, { serial: ++this.liveSerial, message: p });
        this.update({ messages: mergeMessages(this.state.messages, [p]) });
        this.rememberHistory();
        if (p.senderUserId !== this.userId) this.clearOtherTyping();
      }),
      on("message:sent", (p: { clientMessageId: string; messageId: string }) =>
        this.acknowledge(p),
      ),
      on(
        "message:error",
        (p: { clientMessageId?: string; message?: string; code?: string }) => {
          if (!p?.clientMessageId) return;
          const local = this.state.messages.find(
            (m) =>
              m.clientMessageId === p.clientMessageId && m.status !== "sent",
          );
          if (!local) return;
          this.clearSend(p.clientMessageId);
          this.update({
            messages: this.state.messages.map((m) =>
              m === local
                ? {
                    ...m,
                    status:
                      p.code === "INTERNAL_ERROR" ? "unconfirmed" : "error",
                    error: p.message || "Message rejected. Please retry.",
                  }
                : m,
            ),
          });
          if (p.code === "MATCH_NOT_ACTIVE") {
            this.end();
          }
        },
      ),
      on("typing:start", (p: { matchId: string; userId: string }) => {
        if (
          p?.matchId !== this.matchId ||
          !p.userId ||
          p.userId === this.userId ||
          !socket.connected ||
          this.state.ended
        )
          return;
        this.clearOtherTyping();
        this.update({ otherTyping: true });
        this.incomingTyping = this.schedule(() => {
          if (alive()) this.clearOtherTyping();
        }, 7000);
      }),
      on("typing:stop", (p: { matchId: string; userId: string }) => {
        if (p?.matchId === this.matchId && p.userId && p.userId !== this.userId)
          this.clearOtherTyping();
      }),
      on("match:ended", (p: { matchId: string }) => {
        if (p?.matchId !== this.matchId) return;
        this.end();
      }),
    ];
    if (socket.connected) this.join();
    else this.disconnected();
    return () => {
      for (const off of cleanup) off();
      if (this.lifetime !== lifetime) return;
      this.stopTyping();
      this.disconnected();
      ++this.lifetime;
      this.current = () => false;
      this.syncing = null;
      this.syncAgain = false;
      this.olderFlight = false;
      this.update({ syncing: false, loadingOlder: false });
    };
  }
  join = () => {
    if (!this.current() || this.state.ended || !this.socket?.connected) return;
    if (this.joinTimer) this.cancel(this.joinTimer);
    this.update({ canSend: false, connectionError: null });
    const alive = this.capture();
    this.joinTimer = this.schedule(() => {
      if (alive())
        this.update({
          connectionError:
            "Chat connection could not be confirmed. Please reconnect.",
          canSend: false,
        });
    }, 8000);
    this.socket.emit("room:join", { matchId: this.matchId });
  };
  private clearSend(id: string) {
    const timer = this.sendTimers.get(id);
    if (timer) this.cancel(timer);
    this.sendTimers.delete(id);
  }
  private end() {
    this.disconnected();
    this.syncAgain = false;
    this.update({
      ended: true,
      nextCursor: null,
      historyError: null,
      syncError: null,
      connectionError: "This match is no longer active.",
    });
  }
  markEnded = () => this.end();
  private clearOtherTyping() {
    if (this.incomingTyping) this.cancel(this.incomingTyping);
    this.incomingTyping = undefined;
    this.update({ otherTyping: false });
  }
  private disconnected() {
    if (this.joinTimer) this.cancel(this.joinTimer);
    this.joinTimer = undefined;
    this.stopTyping();
    this.clearOtherTyping();
    for (const id of this.sendTimers.keys()) this.clearSend(id);
    this.update({
      canSend: false,
      connectionError: this.state.ended
        ? "This match is no longer active."
        : null,
      messages: this.state.messages.map((m) =>
        m.status === "sending" ? { ...m, status: "unconfirmed" } : m,
      ),
    });
  }
  sync = (): Promise<void> => {
    if (!this.current() || this.state.ended) return Promise.resolve();
    if (this.syncing) {
      this.syncAgain = true;
      return this.syncing;
    }
    const alive = this.capture();
    const run = async () => {
      do {
        this.syncAgain = false;
        this.update({ syncing: true, syncError: null });
        try {
          const baseline = this.baseline;
          let reset = !baseline,
            serial = this.liveSerial;
          let page = this.page(
            await this.deps.fetchPage(
              baseline ? { since: `${baseline.id}|${baseline.createdAt}` } : {},
            ),
          );
          if (!alive() || this.state.ended) return;
          if (page.hasMore) {
            reset = true;
            serial = this.liveSerial;
            page = this.page(await this.deps.fetchPage({}));
            if (!alive() || this.state.ended) return;
          }
          if (reset) {
            ++this.historyRevision;
            const retained = this.state.messages.filter(
              (m) => m.status !== "sent",
            );
            const newest = [...page.messages].sort(compareMessages).at(-1);
            const live = [...this.liveRows.values()]
              .filter(
                (row) =>
                  row.serial > serial ||
                  !newest ||
                  compareMessages(row.message, newest) > 0,
              )
              .map((row) => row.message);
            this.update({
              historyReady: true,
              messages: mergeMessages(
                mergeMessages(retained, page.messages),
                live,
              ),
              nextCursor: page.nextCursor ?? null,
              historyError: null,
            });

          } else
            this.update({
              messages: mergeMessages(this.state.messages, page.messages),
            });
          const newest = [...page.messages].sort(compareMessages).at(-1);
          if (reset) this.baseline = newest ?? null;
          else if (
            newest &&
            (!this.baseline || compareMessages(newest, this.baseline) > 0)
          )
            this.baseline = newest;
          this.rememberHistory();
          // Only arrivals after the latest HTTP snapshot need retaining on reset.
          for (const [id, row] of this.liveRows)
            if (
              this.baseline &&
              compareMessages(row.message, this.baseline) <= 0
            )
              this.liveRows.delete(id);
        } catch (error) {
          if (alive() && !this.state.ended) {
            this.deps.onReadError?.(error);
            this.update({
              syncError:
                error instanceof Error
                  ? error.message
                  : "Could not refresh messages. Please retry.",
            });
          }
        }
      } while (alive() && !this.state.ended && this.syncAgain);
    };
    this.syncing = run().finally(() => {
      if (alive()) {
        this.syncing = null;
        this.update({ syncing: false });
      }
    });
    return this.syncing;
  };
  older = async () => {
    if (
      !this.current() ||
      !this.state.nextCursor ||
      this.olderFlight ||
      this.state.ended
    )
      return;
    this.olderFlight = true;
    const alive = this.capture(),
      revision = this.historyRevision,
      cursor = this.state.nextCursor;
    this.update({ loadingOlder: true, historyError: null });
    try {
      const page = this.page(await this.deps.fetchPage({ cursor }));
      if (!alive() || this.state.ended || revision !== this.historyRevision)
        return;
      if (page.nextCursor === cursor)
        throw Error("History did not advance. Please retry later.");
      this.update({
        messages: mergeMessages(this.state.messages, page.messages),
        nextCursor: page.nextCursor ?? null,
      });
      this.rememberHistory();
    } catch (error) {
      if (alive() && !this.state.ended && revision === this.historyRevision) {
        this.deps.onReadError?.(error);
        this.update({
          historyError:
            error instanceof Error
              ? error.message
              : "Could not load older messages.",
        });
      }
    } finally {
      if (alive()) {
        this.olderFlight = false;
        this.update({ loadingOlder: false });
      }
    }
  };
  private acknowledge(p: {
    clientMessageId: string;
    messageId: string;
    createdAt?: string;
  }) {
    if (
      !p ||
      typeof p.messageId !== "string" ||
      !p.messageId ||
      typeof p.clientMessageId !== "string"
    )
      return;
    const local = this.state.messages.find(
      (m) => m.clientMessageId === p.clientMessageId,
    );
    if (!local) return;
    this.clearSend(p.clientMessageId);
    const canonical = this.state.messages.find(
      (m) => m.id === p.messageId && m.status === "sent",
    );
    const row = {
      ...local,
      ...canonical,
      ...(!canonical &&
      typeof p.createdAt === "string" &&
      Number.isFinite(Date.parse(p.createdAt))
        ? { createdAt: p.createdAt }
        : {}),
      id: p.messageId,
      status: "sent" as const,
      clientMessageId: p.clientMessageId,
      error: undefined,
    };
    this.liveRows.set(row.id, { serial: ++this.liveSerial, message: row });
    this.update({
      messages: [
        ...this.state.messages.filter(
          (m) => m !== local && m.id !== p.messageId,
        ),
        row,
      ].sort(compareMessages),
    });
  }
  private emit(row: ChatMessage) {
    if (
      !this.current() ||
      !this.socket?.connected ||
      !this.state.canSend ||
      !row.clientMessageId
    )
      return false;
    const id = row.clientMessageId,
      alive = this.capture();
    this.clearSend(id);
    this.update({
      messages: this.state.messages.map((m) =>
        m === row ? { ...m, status: "sending", error: undefined } : m,
      ),
    });
    this.sendTimers.set(
      id,
      this.schedule(() => {
        if (alive()) {
          this.sendTimers.delete(id);
          this.update({
            messages: this.state.messages.map((m) =>
              m.clientMessageId === id && m.status === "sending"
                ? { ...m, status: "unconfirmed" }
                : m,
            ),
          });
        }
      }, 10000),
    );
    this.socket.emit("message", {
      matchId: this.matchId,
      clientMessageId: id,
      content: row.content,
    });
    this.stopTyping();
    return true;
  }
  async sendWhenReady(content: string, reconnect: () => void): Promise<boolean> {
    if (!this.current() || this.state.ended) return false;
    if (this.socket?.connected && this.state.canSend) return this.send(content);

    const current = this.capture();
    const ready = await new Promise<boolean>((resolve) => {
      const finish = (value: boolean) => {
        unsubscribe();
        this.cancel(timer);
        resolve(value);
      };
      const unsubscribe = this.subscribe(() => {
        if (!current() || this.state.ended || this.state.connectionError) finish(false);
        else if (this.socket?.connected && this.state.canSend) finish(true);
      });
      const timer = this.schedule(() => finish(false), 8000);
      if (!this.socket?.connected) reconnect();
      else if (this.joinTimer === undefined) this.join();
    });
    return ready && current() && !this.state.ended && this.send(content);
  }
  send = (content: string) => {
    if (
      !content.trim() ||
      content.length > 2000 ||
      !this.current() ||
      !this.socket?.connected ||
      !this.state.canSend
    )
      return false;
    const id = globalThis.crypto.randomUUID();
    const row: ChatMessage = {
      id,
      clientMessageId: id,
      matchId: this.matchId,
      senderUserId: this.userId,
      content,
      createdAt: new Date().toISOString(),
      status: "sending",
    };
    this.update({ messages: [...this.state.messages, row] });
    return this.emit(row);
  };
  retry = (id: string) => {
    const row = this.state.messages.find(
      (m) => m.id === id && ["error", "unconfirmed"].includes(m.status),
    );
    return row ? this.emit(row) : false;
  };
  notifyTyping = () => {
    if (!this.current() || !this.socket?.connected || !this.state.canSend)
      return;
    if (Date.now() - this.typingAt > 2000) {
      this.socket.emit("typing:start", { matchId: this.matchId });
      this.typingAt = Date.now();
    }
    if (this.outgoingTyping) this.cancel(this.outgoingTyping);
    const alive = this.capture();
    this.outgoingTyping = this.schedule(() => {
      if (alive()) this.stopTyping();
    }, 2500);
  };
  stopTyping = () => {
    if (this.outgoingTyping) this.cancel(this.outgoingTyping);
    this.outgoingTyping = undefined;
    if (this.typingAt && this.current() && this.socket?.connected)
      this.socket.emit("typing:stop", { matchId: this.matchId });
    this.typingAt = 0;
  };
}
