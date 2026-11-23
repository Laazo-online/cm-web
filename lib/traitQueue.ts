import type { TraitChoice } from "./onboarding";

export type FailedAnswer = { questionId: string; choice: TraitChoice; message: string; status?: number };
type Result = { error: string | null; status?: number; data?: { percentage: number } | null };
type Item = { questionId: string; choice: TraitChoice };

export class TraitQueue {
  private items: Item[] = [];
  private running = false;
  private disposed = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private wake: (() => void) | null = null;
  private listeners = new Set<() => void>();
  private waiters: (() => void)[] = [];
  failure: FailedAnswer | null = null;
  results = new Map<string, number>();
  constructor(private send: (item: Item) => Promise<Result>) {}
  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private notify() { this.listeners.forEach(fn => fn()); }
  enqueue(item: Item) {
    if (this.disposed || this.failure || this.items.some(x => x.questionId === item.questionId)) return false;
    this.items.push(item); this.notify(); void this.run(); return true;
  }
  retry() {
    if (!this.failure || this.disposed) return false;
    const { questionId, choice } = this.failure; this.failure = null;
    return this.enqueue({ questionId, choice });
  }
  private async run() {
    if (this.running || this.disposed) return;
    this.running = true;
    while (this.items.length && !this.disposed && !this.failure) {
      const item = this.items[0];
      let result = await this.attempt(item);
      if (this.disposed) break;
      if (result.error && (result.status === undefined || result.status >= 500)) {
        await new Promise<void>(resolve => { this.wake = resolve; this.timer = setTimeout(resolve, 900); });
        this.timer = null; this.wake = null;
        if (this.disposed) break;
        result = await this.attempt(item);
      }
      if (this.disposed) break;
      if (result.error) { this.failure = { ...item, message: result.error, status: result.status }; this.items = []; }
      else { if (typeof result.data?.percentage === "number") this.results.set(item.questionId, result.data.percentage); this.items.shift(); }
      this.notify();
    }
    this.running = false;
    this.waiters.splice(0).forEach(resolve => resolve());
    this.notify();
  }
  private async attempt(item: Item): Promise<Result> {
    try { return await this.send(item); } catch { return { error: "Could not reach the server. Please try again." }; }
  }
  async drain() { while (this.running && !this.disposed) await new Promise<void>(resolve => this.waiters.push(resolve)); return !this.disposed && !this.failure; }
  dispose() { this.disposed = true; this.items = []; if (this.timer) clearTimeout(this.timer); this.wake?.(); this.waiters.splice(0).forEach(resolve => resolve()); this.listeners.clear(); }
}
