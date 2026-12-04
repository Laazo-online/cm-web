export class SocketEligibility {
  private owners = 0;
  private visible = true;
  setVisible(visible: boolean) {
    this.visible = visible;
  }
  allowed() {
    return this.owners > 0 && this.visible;
  }
  enter() {
    this.owners++;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        this.owners--;
      }
    };
  }
}
