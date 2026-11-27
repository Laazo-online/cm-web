export class ActivationGuard {
  private ticket = 0;
  constructor(private setBusy: (busy: boolean) => void) {}
  begin() {
    this.setBusy(true);
    return ++this.ticket;
  }
  current(ticket: number) {
    return ticket === this.ticket;
  }
  invalidate(release = true) {
    this.ticket++;
    if (release) this.setBusy(false);
  }
}
