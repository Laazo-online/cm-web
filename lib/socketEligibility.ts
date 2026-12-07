export class SocketEligibility {
  private session: number | null = null;
  private visible = false;

  setSession(generation: number | null) {
    this.session = generation;
  }

  setVisible(visible: boolean) {
    this.visible = visible;
  }

  allowed(generation: number) {
    return this.session === generation && this.visible;
  }
}
