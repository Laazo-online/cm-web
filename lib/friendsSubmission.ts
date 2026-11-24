export type FriendsResult = {
  kind: "ready" | "pending" | "stale";
  error?: string;
};
export class FriendsSubmission {
  private flight: Promise<FriendsResult> | null = null;
  constructor(
    private post: () => Promise<{ error: string | null }>,
    private status: () => Promise<{ completed: boolean }>,
    private current: () => boolean = () => true,
    private wait: () => Promise<void> = () =>
      new Promise((resolve) => setTimeout(resolve, 1500)),
  ) {}
  run(): Promise<FriendsResult> {
    if (this.flight) return this.flight;
    this.flight = this.execute();
    return this.flight;
  }
  private async execute(): Promise<FriendsResult> {
    const result = await this.post();
    if (!this.current()) return { kind: "stale" };
    for (let i = 0; i < 3; i++) {
      try {
        const status = await this.status();
        if (!this.current()) return { kind: "stale" };
        if (status.completed) return { kind: "ready" };
      } catch {
        if (!this.current()) return { kind: "stale" };
      }
      if (i < 2) await this.wait();
      if (!this.current()) return { kind: "stale" };
    }
    return {
      kind: "pending",
      ...(result.error ? { error: result.error } : {}),
    };
  }
}
