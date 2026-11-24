export type OwnerResult = {
  kind: "ready" | "acknowledged" | "ambiguous" | "rejected";
  error?: string;
};
export class FriendsOwner {
  private flight: Promise<OwnerResult> | null = null;
  private state: OwnerResult | null = null;
  private retryAfter = 0;
  submit(
    post: () => Promise<{
      error: string | null;
      status?: number;
      uncertain?: boolean;
    }>,
    status: () => Promise<boolean>,
    wait: () => Promise<void> = () =>
      new Promise((resolve) => setTimeout(resolve, 1500)),
  ): Promise<OwnerResult> {
    if (this.flight) return this.flight;
    if (this.state?.kind === "ready" || this.state?.kind === "acknowledged")
      return Promise.resolve(this.state);
    this.flight = this.execute(post, status, wait).finally(() => {
      this.flight = null;
    });
    return this.flight;
  }
  private async execute(
    post: () => Promise<{
      error: string | null;
      status?: number;
      uncertain?: boolean;
    }>,
    status: () => Promise<boolean>,
    wait: () => Promise<void>,
  ): Promise<OwnerResult> {
    try {
      if (await status()) return (this.state = { kind: "ready" });
    } catch {
      return (this.state = {
        kind: "ambiguous",
        error: "Could not verify your profile. Check again before retrying.",
      });
    }
    if (this.state?.kind === "ambiguous" && Date.now() < this.retryAfter)
      return this.state;
    const result = await post();
    if (
      result.error &&
      result.status &&
      !result.uncertain &&
      ![502, 504].includes(result.status)
    )
      return (this.state = { kind: "rejected", error: result.error });
    const acknowledged = !result.error;
    this.state = acknowledged
      ? { kind: "acknowledged" }
      : { kind: "ambiguous", error: result.error ?? undefined };
    if (!acknowledged) this.retryAfter = Date.now() + 60000;
    for (let i = 0; i < 3; i++) {
      try {
        if (await status()) return (this.state = { kind: "ready" });
      } catch {
        /* retain outcome for manual check */
      }
      if (i < 2) await wait();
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
