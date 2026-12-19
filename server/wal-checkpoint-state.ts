// Spec file 01, section 8.9 row 2 (AUD-01-055): shared Int32 checkpoint state (0 Idle, 1 Running, 2 Closed).
// Shutdown sets Closed and waits up to 5,000 ms for a running pass to end. The wait is woken by Atomics.notify.
// Cell 0 holds the state word. Cell 1 holds whether a pass is in progress, so Closed can be set while a pass runs.
export const CHECKPOINT_IDLE = 0;
export const CHECKPOINT_RUNNING = 1;
export const CHECKPOINT_CLOSED = 2;
export const CHECKPOINT_SHUTDOWN_WAIT_MS = 5000;

// Atomics.waitAsync is in ES2024; the project lib setting predates it, so it is typed here.
type WaitAsync = (
  ta: Int32Array,
  index: number,
  value: number,
  timeout: number,
) => { async: boolean; value: Promise<string> | string };
const waitAsync = (Atomics as unknown as { waitAsync: WaitAsync }).waitAsync.bind(Atomics);

const STATE = 0;
const IN_PASS = 1;

export class WalCheckpointState {
  readonly buffer = new SharedArrayBuffer(8);
  private readonly cells = new Int32Array(this.buffer);

  state(): number {
    return Atomics.load(this.cells, STATE);
  }

  /** Moves Idle to Running. Returns false when a pass is already running or the state is Closed. */
  begin(): boolean {
    if (
      Atomics.compareExchange(this.cells, STATE, CHECKPOINT_IDLE, CHECKPOINT_RUNNING) !==
      CHECKPOINT_IDLE
    )
      return false;
    Atomics.store(this.cells, IN_PASS, 1);
    return true;
  }

  /** Ends a pass. The state returns to Idle unless shutdown closed it. Wakes a waiting shutdown. */
  end() {
    Atomics.store(this.cells, IN_PASS, 0);
    Atomics.compareExchange(this.cells, STATE, CHECKPOINT_RUNNING, CHECKPOINT_IDLE);
    Atomics.notify(this.cells, IN_PASS);
  }

  close() {
    Atomics.store(this.cells, STATE, CHECKPOINT_CLOSED);
  }

  /** Sets Closed, then waits up to limitMs for a running pass to end. Resolves 'drained' or 'timeout'. */
  async shutdown(limitMs: number = CHECKPOINT_SHUTDOWN_WAIT_MS): Promise<'drained' | 'timeout'> {
    this.close();
    const deadline = Date.now() + limitMs;
    while (Atomics.load(this.cells, IN_PASS) === 1) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return 'timeout';
      const waiter = waitAsync(this.cells, IN_PASS, 1, remaining);
      if (waiter.async) await waiter.value;
    }
    return 'drained';
  }
}
