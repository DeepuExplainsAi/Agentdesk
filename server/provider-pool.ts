import { isIdleReclaimable, isStalled } from './provider-health';
import { RECLAIM_SWEEP_MS } from './idle-reclaim';
import { PROVIDER_IDLE_INTERVAL_MS, PROVIDER_TURN_STALL_MS } from './provider-timing';
import { type LaunchGate, type LaunchBreaker } from './launch-gate';
// Long-lived provider processes: one child per provider key serves many turns.
// A turn is one JSON line on stdin and the child's lines until a {"type":"turn.end"} line.
// A child that exits restarts after an exponential backoff (capped). Health is reported on every
// state change so the owner can record it and the UI can show it.
// Both output streams are read for the child's whole life: stdout lines outside a turn are dropped,
// stderr keeps only its last bytes, so neither pipe can fill and block the child.
import { spawn, type ChildProcess } from 'node:child_process';
import { PublicError } from './public-error';
import { redactSecrets } from './secret-redaction';

export const STDERR_KEEP = 8192;
export const LINE_CAP = 1_000_000;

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
  /** AUD-01-098: cold launches take a gate permit (held until the child spawns, fails or exits); a tripped breaker stops restarts. */
  launch?: { gate: LaunchGate; breakerFor: () => LaunchBreaker };
  /** The child leads its own process group; a stop signals the whole group. */
  group?: boolean;
  baseMs?: number;
  maxMs?: number;
  maxRestarts?: number;
  healthyAfterMs?: number;
  /** A turn with no stdout progress past this many ms fails and its process is retired (default 300 s). */
  stallMs?: number;
  /** An idle, not-busy process is stopped past this many ms (default 600 s). */
  idleMs?: number;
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
  /** Resolves when a retired child has exited; the next turn waits for it. */
  exited?: Promise<void>;
  queue: Promise<unknown>;
  stderr: string;
  /** Pending while a crashed child's process group is being cleared; no replacement starts before it. */
  cleanup?: Promise<void>;
  /** The running turn's stdout consumer; undefined between turns. */
  sink?: (chunk: string) => void;
  /** AUD-01-098: crash breaker for this provider key (set when a launch gate is configured). */
  breaker?: LaunchBreaker;
  /** True while a turn is running; a running turn is never reclaimed. */
  running?: boolean;
  /** When the process last started or finished a turn (spec file 01 row 303 idle clock). */
  lastUsedAt?: number;
};

export class ProviderPool {
  private slots = new Map<string, Slot>();
  private closed = false;
  private stopSweep?: () => void;
  constructor(private opts: PoolOptions) {}
  private get baseMs() {
    return this.opts.baseMs ?? 500;
  }
  private get maxMs() {
    return this.opts.maxMs ?? 30_000;
  }
  private get stallMs() {
    return this.opts.stallMs ?? PROVIDER_TURN_STALL_MS;
  }
  private get idleMs() {
    return this.opts.idleMs ?? PROVIDER_IDLE_INTERVAL_MS;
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
        stderr: '',
      };
      this.slots.set(key, slot);
    }
    return slot;
  }
  /** One breaker per provider key, so one provider's crashes never stop another. */
  private breakerOf(slot: Slot): LaunchBreaker {
    slot.breaker ??= this.opts.launch!.breakerFor();
    return slot.breaker;
  }
  /** Starts a child through the launch gate when one is configured; without a gate the start is synchronous. */
  private launchGated(key: string, slot: Slot): Promise<void> {
    const launch = this.opts.launch;
    if (!launch) {
      this.start(key, slot);
      return Promise.resolve();
    }
    const breaker = this.breakerOf(slot);
    const refuse = () => {
      this.set(slot, key, { state: 'failed', pid: undefined });
      return Promise.reject(new PublicError('Provider failed; restart it from the provider manager'));
    };
    if (breaker.tripped()) return refuse();
    return launch.gate.acquire().then((release) => {
      if (this.closed || slot.child) {
        release();
        return;
      }
      if (breaker.tripped()) {
        release();
        return refuse();
      }
      this.start(key, slot, release);
      const started = slot.child as ChildProcess | undefined;
      if (started && started.pid === undefined) {
        this.failedStart(key, slot, started);
        throw new PublicError('Provider could not start');
      }
    });
  }
  private start(key: string, slot: Slot, release?: () => void) {
    const child = this.opts.spawn(key);
    if (release) {
      child.once('spawn', release);
      child.once('error', release);
      child.once('exit', release);
    }
    slot.child = child;
    slot.startedAt = this.now();
    slot.lastUsedAt = slot.startedAt;
    slot.stderr = '';
    // Drain both streams for the child's life, and keep a write after exit from crashing the process.
    child.stdin?.on('error', () => {});
    child.stderr?.on('data', (chunk) => {
      slot.stderr = (slot.stderr + String(chunk)).slice(-STDERR_KEEP);
    });
    child.stdout?.setEncoding('utf8');
    child.stdout?.on('data', (chunk: string) => slot.sink?.(chunk));
    this.set(slot, key, { state: 'ready', pid: child.pid, retryAt: undefined });
    child.on('error', () => {
      // A failed spawn has no pid and will never run: it is replaced by the next turn.
      if (child.pid === undefined) this.failedStart(key, slot, child);
    });
    child.on('exit', (code) => this.gone(key, slot, child, code));
  }
  /** A spawn that never ran: the child is dropped at once so the next turn starts a fresh one. */
  private failedStart(key: string, slot: Slot, child: ChildProcess) {
    if (slot.child !== child) return;
    slot.child = undefined;
    this.set(slot, key, { state: 'starting', pid: undefined });
  }
  /** A child has ended. An operator stop is not a crash; any other end backs off and restarts. */
  private gone(key: string, slot: Slot, child: ChildProcess, code: number | null) {
    if (slot.child !== child) return;
    slot.child = undefined;
    if (this.closed) return;
    if (slot.stopping) {
      // An operator stop: not a crash, no backoff; the next turn starts a fresh process.
      slot.stopping = false;
      this.set(slot, key, { state: 'starting', pid: undefined });
      return;
    }
    // Clear the crashed child's process group (grandchildren included) before any replacement.
    const cleanup: Promise<void> = this.clearGroup(child.pid).then(() => {
      if (slot.cleanup === cleanup) slot.cleanup = undefined;
    });
    slot.cleanup = cleanup;
    // A child that stayed up long enough resets the backoff.
    if (this.now() - slot.startedAt >= (this.opts.healthyAfterMs ?? 60_000)) slot.failures = 0;
    slot.failures += 1;
    const restarts = slot.health.restarts + 1;
    if (slot.failures > this.maxRestarts) {
      this.set(slot, key, { state: 'failed', pid: undefined, lastExit: code, restarts });
      return;
    }
    if (this.opts.launch) {
      const breaker = this.breakerOf(slot);
      breaker.crashed(slot.startedAt, this.now());
      if (breaker.tripped()) {
        this.set(slot, key, { state: 'failed', pid: undefined, lastExit: code, restarts });
        return;
      }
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
      if (this.closed) return;
      void cleanup.then(() => {
        if (!this.closed && !slot.child && !slot.timer) void this.launchGated(key, slot).catch(() => {});
      });
    }, backoffMs);
  }
  /** Signals the group and waits until no member is left (POSIX). Resolves at once elsewhere. */
  private clearGroup(pid: number | undefined): Promise<void> {
    if (!this.opts.group || !pid || process.platform === 'win32') return Promise.resolve();
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const deadline = Date.now() + 3000;
      const poll = () => {
        let alive = true;
        try {
          process.kill(-pid, 0);
        } catch {
          alive = false;
        }
        if (!alive || Date.now() >= deadline) resolve();
        else setTimeout(poll, 25);
      };
      poll();
    });
  }
  /** Runs one turn on the key's process, starting or restarting it when needed. */
  /**
   * Runs one turn. The optional signal cancels this request only: a queued request is removed and
   * never reaches the child; an in-flight request ends its own child and rejects once it has exited.
   */
  run(
    key: string,
    request: unknown,
    onLine: (event: any) => void,
    signal?: AbortSignal,
  ): Promise<{ pid: number }> {
    const slot = this.slot(key);
    return new Promise((resolve, reject) => {
      let started = false;
      const cancelled = new PublicError('Turn cancelled');
      const onAbort = () => {
        if (!started) reject(cancelled);
      };
      if (signal?.aborted) return reject(cancelled);
      signal?.addEventListener('abort', onAbort, { once: true });
      const turn = slot.queue.then(() => {
        signal?.removeEventListener('abort', onAbort);
        if (signal?.aborted) return Promise.reject(cancelled);
        started = true;
        return this.turn(key, slot, request, onLine, signal);
      });
      slot.queue = turn.catch(() => {});
      turn.then(resolve, reject);
    });
  }
  private turn(
    key: string,
    slot: Slot,
    request: unknown,
    onLine: (event: any) => void,
    signal?: AbortSignal,
  ): Promise<{ pid: number }> {
    if (this.closed) return Promise.reject(new PublicError('Provider pool closed'));
    // A continuation (after cleanup or a retired child's exit) can arrive after its request was cancelled.
    if (signal?.aborted) return Promise.reject(new PublicError('Turn cancelled'));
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
      if (slot.cleanup)
        return slot.cleanup.then(() => this.turn(key, slot, request, onLine, signal));
      if (this.opts.launch) {
        return this.launchGated(key, slot).then(() => this.turn(key, slot, request, onLine, signal));
      }
      this.start(key, slot);
      const started = slot.child as ChildProcess | undefined;
      if (started && started.pid === undefined) {
        this.failedStart(key, slot, started);
        return Promise.reject(new PublicError('Provider could not start'));
      }
    }
    // A retired child is still closing: its input is gone, so the next turn waits for its exit.
    if (slot.child && slot.stopping && slot.exited)
      return slot.exited.then(() => this.turn(key, slot, request, onLine, signal));
    const child = slot.child!;
    const pid = child.pid!;
    return new Promise((resolve, reject) => {
      let done = false;
      let pending = '';
      let cancelling = false;
      // Stall clock: any stdout chunk is progress. The timer re-arms for the time still left in the deadline.
      let lastProgressAt = this.now();
      let stallTimer: ReturnType<typeof setTimeout> | undefined;
      const checkStall = () => {
        if (done) return;
        if (isStalled({ lastProgressAt, now: this.now(), deadlineMs: this.stallMs })) {
          retire();
          return finish(new PublicError('Provider made no progress before the stall deadline'));
        }
        stallTimer = setTimeout(checkStall, Math.max(1, this.stallMs - (this.now() - lastProgressAt)));
      };
      const finish = (error?: Error) => {
        if (done) return;
        done = true;
        clearTimeout(stallTimer);
        slot.sink = undefined;
        slot.running = false;
        slot.lastUsedAt = this.now();
        child.removeListener('exit', onExit);
        signal?.removeEventListener('abort', onCancel);
        error ? reject(error) : resolve({ pid });
      };
      // The rejection waits for the child's exit: the cancelled request's terminal state.
      const onExit = () =>
        finish(
          cancelling
            ? new PublicError('Turn cancelled')
            : new PublicError('Provider exited during the turn'),
        );
      // This child carries only this request; an intentional end is not a crash, so no backoff.
      const retire = () => {
        slot.stopping = true;
        slot.exited = new Promise<void>((resolve) => child.once('exit', () => resolve()));
        this.kill(child);
      };
      const onCancel = () => {
        if (done) return;
        cancelling = true;
        retire();
      };
      signal?.addEventListener('abort', onCancel, { once: true });
      const handle = (line: string) => {
        let event: any;
        try {
          // Persistent children: a registered secret is redacted before the line is parsed (spec row 134).
          event = JSON.parse(redactSecrets(line));
        } catch {
          return;
        }
        // After a cancel, a buffered turn end is not this turn's boundary: the exit rejects the turn.
        if (cancelling) return;
        if (event?.type === 'turn.end') return finish();
        try {
          onLine(event);
        } catch (error) {
          // The consumer's failure fails this turn, and the rest of the failed turn may still be
          // in the stream. Retire this child (an intentional end, no backoff); the next turn starts fresh.
          retire();
          finish(
            error instanceof Error ? error : new PublicError('Provider event could not be handled'),
          );
        }
      };
      // Only the capped part of a line is ever buffered: the cap is checked before a chunk is appended.
      slot.running = true;
      stallTimer = setTimeout(checkStall, this.stallMs);
      slot.sink = (chunk: string) => {
        if (done) return;
        lastProgressAt = this.now();
        let start = 0;
        for (;;) {
          const newline = chunk.indexOf('\n', start);
          const end = newline < 0 ? chunk.length : newline;
          if (pending.length + (end - start) > LINE_CAP) {
            // Retire the child first: a successor waits for its exit, never writes to it.
            retire();
            return finish(new PublicError('Provider output line exceeded the cap'));
          }
          pending += chunk.slice(start, end);
          if (newline < 0) return;
          const line = pending;
          pending = '';
          handle(line);
          if (done) return;
          start = newline + 1;
        }
      };
      child.once('exit', onExit);
      child.stdin!.write(JSON.stringify(request) + '\n', (error) => {
        // A late write error after the turn ended must not retire a child that already exited.
        if (!error || done) return;
        // A child whose input failed cannot take a turn: retire it before the request fails.
        retire();
        finish(new PublicError('Provider input closed'));
      });
    });
  }
  /** Ends the key's process on purpose (turn stopped, timed out, or config changed). The next turn starts a new one. */
  stop(key: string): Promise<void> {
    const slot = this.slots.get(key);
    if (!slot) return Promise.resolve();
    // A pending restart is cancelled: its timer is cleared and no process is spawned later.
    if (slot.timer) {
      clearTimeout(slot.timer);
      slot.timer = undefined;
      this.set(slot, key, { state: 'starting', pid: undefined, retryAt: undefined });
    }
    const child = slot.child;
    if (!child) return Promise.resolve();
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
  /** Stops each process idle past the idle interval (strictly). A running turn is never reclaimed. Returns the keys stopped. */
  async reclaimIdle(): Promise<string[]> {
    const now = this.now();
    const keys: string[] = [];
    for (const [key, slot] of this.slots) {
      if (!slot.child || slot.running) continue;
      if (slot.child.exitCode !== null || slot.child.signalCode !== null) continue;
      if (isIdleReclaimable({ lastUsedAt: slot.lastUsedAt ?? now, now, idleMs: this.idleMs, busy: false }))
        keys.push(key);
    }
    await Promise.all(keys.map((key) => this.stop(key)));
    return keys;
  }
  /** Runs reclaimIdle on an interval (the sweep is RECLAIM_SWEEP_MS in production). Returns a stop function. */
  startIdleSweep(intervalMs: number = RECLAIM_SWEEP_MS): () => void {
    this.stopSweep?.();
    const timer = setInterval(() => {
      void this.reclaimIdle().catch(() => undefined);
    }, intervalMs);
    timer.unref();
    this.stopSweep = () => clearInterval(timer);
    return this.stopSweep;
  }
  sweepRunning(): boolean {
    return this.stopSweep !== undefined;
  }
  health(): PoolHealth[] {
    return [...this.slots.values()].map((s) => ({ ...s.health }));
  }
  /** AUD-03-112 provider-start hold: true while the key's launch breaker has tripped. */
  launchTripped(key: string): boolean {
    return !!this.slots.get(key)?.breaker?.tripped();
  }
  close() {
    this.closed = true;
    this.stopSweep?.();
    this.stopSweep = undefined;
    for (const slot of this.slots.values()) {
      if (slot.timer) clearTimeout(slot.timer);
      if (slot.child) this.kill(slot.child);
    }
  }
}
