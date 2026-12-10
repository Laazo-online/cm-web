export type OwnerResult = {
  kind: "ready" | "queued" | "acknowledged" | "ambiguous" | "rejected";
  error?: string;
};

export function friendsSubmissionDestination(result: OwnerResult) {
  return result.kind === "queued" ? "/friends" : "/onboarding/friends/done";
}
type PostResult = {
  error: string | null;
  data?: { status: "completed" | "queued" } | null;
  status?: number;
  uncertain?: boolean;
  notSent?: boolean;
};
type CheckStatus = () => Promise<boolean | "queued">;
export class FriendsOwner {
  private flight: Promise<OwnerResult> | null = null;
  private state: OwnerResult | null = null;
  private retryAfter = 0;
  submit(
    post: () => Promise<PostResult>,
    status: CheckStatus,
    wait: () => Promise<void> = () =>
      new Promise((resolve) => setTimeout(resolve, 1500)),
  ): Promise<OwnerResult> {
    if (this.flight) return this.flight;
    if (
      this.state?.kind === "ready" ||
      this.state?.kind === "queued" ||
      this.state?.kind === "acknowledged"
    )
      return Promise.resolve(this.state);
    this.flight = this.execute(post, status, wait).finally(() => {
      this.flight = null;
    });
    return this.flight;
  }
  private async execute(
    post: () => Promise<PostResult>,
    status: CheckStatus,
    wait: () => Promise<void>,
  ): Promise<OwnerResult> {
    try {
      const complete = await status();
      if (this.snapshot()?.kind === "ready" || complete === true)
        return (this.state = { kind: "ready" });
      if (complete === "queued") return (this.state = { kind: "queued" });
    } catch {
      if (this.snapshot()?.kind === "ready") return this.state!;
      return (this.state = {
        kind: "ambiguous",
        error: "Could not verify your profile. Check again before retrying.",
      });
    }
    if (this.state?.kind === "ambiguous" && Date.now() < this.retryAfter)
      return this.state;
    if (this.snapshot()?.kind === "ready") return this.state!;
    const result = await post();
    if (this.snapshot()?.kind === "ready") return this.state!;
    if (!result.error && result.data?.status === "queued")
      return (this.state = { kind: "queued" });
    if (
      result.error &&
      (result.notSent ||
        (result.status &&
          !result.uncertain &&
          ![502, 504].includes(result.status)))
    )
      return (this.state = { kind: "rejected", error: result.error });
    const acknowledged = !result.error;
    this.state = acknowledged
      ? { kind: "acknowledged" }
      : { kind: "ambiguous", error: result.error ?? undefined };
    if (!acknowledged) this.retryAfter = Date.now() + 60000;
    for (let i = 0; i < 3; i++) {
      try {
        const complete = await status();
        if (this.snapshot()?.kind === "ready" || complete === true)
          return (this.state = { kind: "ready" });
        if (complete === "queued") return (this.state = { kind: "queued" });
      } catch {
        if (this.snapshot()?.kind === "ready") return this.state!;
        /* retain outcome for manual check */
      }
      if (i < 2) await wait();
      if (this.snapshot()?.kind === "ready") return this.state!;
    }
    return this.state;
  }
  pending() {
    return this.flight;
  }
  snapshot() {
    return this.state;
  }
  confirm() {
    this.state = { kind: "ready" };
  }
  allowRecovery() {
    if (!this.flight && this.state?.kind !== "ready") {
      this.state = null;
      this.retryAfter = 0;
    }
  }
}
let scopeGeneration = -1;
const owners = new Map<string, FriendsOwner>();
export function friendsOwner(
  subject: string,
  generation: number,
): FriendsOwner {
  if (scopeGeneration !== generation) {
    owners.clear();
    scopeGeneration = generation;
  }
  let owner = owners.get(subject);
  if (!owner) {
    owner = new FriendsOwner();
    owners.set(subject, owner);
  }
  return owner;
}
