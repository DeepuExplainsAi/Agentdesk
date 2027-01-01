// Spec file 03 row 096: single-permit serialized writes. Writes run one at a time in call order; a failed write
// rejects only its own caller and never blocks the next write.
export class SerialWriter {
  private tail: Promise<unknown> = Promise.resolve();

  run<T>(write: () => Promise<T>): Promise<T> {
    const next = this.tail.then(write, write);
    this.tail = next.catch(() => undefined);
    return next;
  }
}
