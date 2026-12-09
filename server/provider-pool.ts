// Long-lived provider processes: one child per provider key serves many turns.
// A turn is one JSON line on stdin and the child's lines until a {"type":"turn.end"} line.
// A child that exits restarts after an exponential backoff (capped). Health is reported on every
// state change so the owner can record it and the UI can show it.
import { spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { PublicError } from './public-error';

export type PoolState = 'starting' | 'ready' | 'restarting' | 'failed';
export type PoolHealth = {
  key: string;
  state: PoolState;
  pid?: number;
  restarts: number;
  backoffMs: number;
  retryAt?: number;
  lastExit?: number | null;
  updatedAt: number;
};
export type PoolOptions = {
  spawn: (key: string) => ChildProcess;
  /** The child leads its own process group; a stop signals the whole group. */
  group?: boolean;
  baseMs?: number;
  maxMs?: number;
  maxRestarts?: number;
  healthyAfterMs?: number;
  onHealth?: (health: PoolHealth) => void;
  now?: () => number;
};
type Slot = {
  child?: ChildProcess;
  health: PoolHealth;
  failures: number;
  startedAt: number;
  timer?: ReturnType<typeof setTimeout>;
  stopping?: boolean;
  queue: Promise<unknown>;
};

export class ProviderPool {
  private slots = new Map<string, Slot>();
  private closed = false;
  constructor(private opts: PoolOptions) {}
  private get baseMs() {
    return this.opts.baseMs ?? 500;
  }
  private get maxMs() {
    return this.opts.maxMs ?? 30_000;
  }
  private get maxRestarts() {
    return this.opts.maxRestarts ?? 8;
  }
  private now() {
    return (this.opts.now ?? Date.now)();
  }
  private set(slot: Slot, key: string, patch: Partial<PoolHealth>) {
    slot.health = { ...slot.health, ...patch, key, updatedAt: this.now() };
    this.opts.onHealth?.({ ...slot.health });
  }
  private slot(key: string): Slot {
    let slot = this.slots.get(key);
    if (!slot) {
      slot = {
        health: { key, state: 'starting', restarts: 0, backoffMs: 0, updatedAt: this.now() },
        failures: 0,
        startedAt: 0,
        queue: Promise.resolve(),
      };
      this.slots.set(key, slot);
    }
    return slot;
  }
  private start(key: string, slot: Slot) {
    const child = this.opts.spawn(key);
    slot.child = child;
    slot.startedAt = this.now();
    this.set(slot, key, { state: 'ready', pid: child.pid, retryAt: undefined });
    child.on('error', () => {});
    child.on('exit', (code) => {
      if (slot.child !== child) return;
      slot.child = undefined;
      if (this.closed) return;
      if (slot.stopping) {
        // An operator stop: not a crash, no backoff; the next turn starts a fresh process.
        slot.stopping = false;
        this.set(slot, key, { state: 'starting', pid: undefined });
        return;
      }
      // A child that stayed up long enough resets the backoff.
      if (this.now() - slot.startedAt >= (this.opts.healthyAfterMs ?? 60_000)) slot.failures = 0;
      slot.failures += 1;
      const restarts = slot.health.restarts + 1;
      if (slot.failures > this.maxRestarts) {
        this.set(slot, key, { state: 'failed', pid: undefined, lastExit: code, restarts });
        return;
      }
      const backoffMs = Math.min(this.maxMs, this.baseMs * 2 ** (slot.failures - 1));
      this.set(slot, key, {
        state: 'restarting',
        pid: undefined,
        lastExit: code,
        restarts,
        backoffMs,
        retryAt: this.now() + backoffMs,
      });
      slot.timer = setTimeout(() => {
        slot.timer = undefined;
        if (!this.closed) this.start(key, slot);
      }, backoffMs);
    });
  }
  /** Runs one turn on the key's process, starting or restarting it when needed. */
  run(key: string, request: unknown, onLine: (event: any) => void): Promise<{ pid: number }> {
    const slot = this.slot(key);
    const turn = slot.queue.then(() => this.turn(key, slot, request, onLine));
    slot.queue = turn.catch(() => {});
    return turn;
  }
  private turn(
    key: string,
    slot: Slot,
    request: unknown,
    onLine: (event: any) => void,
  ): Promise<{ pid: number }> {
    if (this.closed) return Promise.reject(new PublicError('Provider pool closed'));
    if (!slot.child) {
      if (slot.health.state === 'failed')
        return Promise.reject(
          new PublicError('Provider failed; restart it from the provider manager'),
        );
      if (slot.timer) {
        const wait = Math.max(0, (slot.health.retryAt ?? 0) - this.now());
        return Promise.reject(
          new PublicError(`Provider is restarting; next attempt in ${Math.ceil(wait / 1000)}s`),
        );
      }
      this.start(key, slot);
    }
    const child = slot.child!;
    const pid = child.pid!;
    return new Promise((resolve, reject) => {
      const reader = createInterface({ input: child.stdout! });
      let done = false;
      const finish = (error?: Error) => {
        if (done) return;
        done = true;
        reader.close();
        child.removeListener('exit', onExit);
        error ? reject(error) : resolve({ pid });
      };
      const onExit = () => finish(new PublicError('Provider exited during the turn'));
      child.once('exit', onExit);
      reader.on('line', (line) => {
        let event: any;
        try {
          event = JSON.parse(line);
        } catch {
          return;
        }
        if (event?.type === 'turn.end') return finish();
        try {
          onLine(event);
        } catch {}
      });
      child.stdin!.write(JSON.stringify(request) + '\n', (error) => {
        if (error) finish(new PublicError('Provider input closed'));
      });
    });
  }
  /** Ends the key's process on purpose (turn stopped or timed out). The next turn starts a new one. */
  stop(key: string): Promise<void> {
    const slot = this.slots.get(key);
    const child = slot?.child;
    if (!slot || !child) return Promise.resolve();
    slot.stopping = true;
    return new Promise<void>((resolve) => {
      child.once('exit', () => resolve());
      this.kill(child);
    });
  }
  private kill(child: ChildProcess) {
    try {
      if (this.opts.group && child.pid) process.kill(-child.pid, 'SIGKILL');
      else child.kill('SIGKILL');
    } catch {
      /* already gone */
    }
  }
  health(): PoolHealth[] {
    return [...this.slots.values()].map((s) => ({ ...s.health }));
  }
  close() {
    this.closed = true;
    for (const slot of this.slots.values()) {
      if (slot.timer) clearTimeout(slot.timer);
      if (slot.child) this.kill(slot.child);
    }
  }
}
