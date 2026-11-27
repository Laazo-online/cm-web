export class SocketEligibility {
  private owners = 0;
  allowed() {
    return this.owners > 0;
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
