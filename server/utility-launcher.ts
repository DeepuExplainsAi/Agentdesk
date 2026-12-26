// Spec file 00 row 151 (AUD-01-049): coordinator side of the utility child. Frames come from child-protocol.ts.
import { fork, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ChildProtocol } from './child-protocol';
import { CHILD_START_DEADLINE_MS } from './execution-timing';

export interface UtilityChild {
  request(op: string, payload: unknown): Promise<unknown>;
  onChunk(listener: (stream: 'stdout' | 'stderr', data: string) => void): void;
  onExit(listener: (code: number | null, signal: string | null) => void): void;
  close(): Promise<void>;
}

/** Starts the utility child and resolves once it sends its ready frame, or rejects after the start deadline. */
export function startUtilityChild(): Promise<UtilityChild> {
  return new Promise((resolve, reject) => {
    const protocol = new ChildProtocol();
    const child: ChildProcess = fork(fileURLToPath(new URL('./utility-child.mjs', import.meta.url)), [], {
      stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
      execArgv: [],
    });
    const pending = new Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
    const chunkListeners: ((stream: 'stdout' | 'stderr', data: string) => void)[] = [];
    const exitListeners: ((code: number | null, signal: string | null) => void)[] = [];
    let ready = false;

    protocol.onResponse = (id, payload) => {
      const waiter = pending.get(id);
      if (!waiter) return;
      pending.delete(id);
      const body = payload as { ok?: boolean; error?: string };
      if (body?.ok) waiter.resolve(payload);
      else waiter.reject(new Error(body?.error || 'Utility child request failed'));
    };
    protocol.onChunk = (stream, data) => {
      for (const listener of chunkListeners) listener(stream, data);
    };
    protocol.onExit = (code, signal) => {
      for (const listener of exitListeners) listener(code, signal);
    };

    const startTimer = setTimeout(() => {
      if (ready) return;
      child.kill();
      reject(new Error('Utility child did not start'));
    }, CHILD_START_DEADLINE_MS);

    child.on('message', (message) => {
      const result = protocol.receive(message as never);
      if (result === 'ready' && !ready) {
        ready = true;
        clearTimeout(startTimer);
        resolve({
          request(op, payload) {
            let frame;
            try {
              frame = protocol.request(op, payload).frame;
            } catch (error) {
              return Promise.reject(error);
            }
            return new Promise((res, rej) => {
              pending.set(frame.id, { resolve: res, reject: rej });
              child.send(frame);
            });
          },
          onChunk(listener) {
            chunkListeners.push(listener);
          },
          onExit(listener) {
            exitListeners.push(listener);
          },
          close() {
            return new Promise((done) => {
              if (child.exitCode !== null || child.signalCode !== null) return done();
              child.once('exit', () => done());
              child.disconnect();
              setTimeout(() => child.kill(), 1000).unref();
            });
          },
        });
      }
    });
    child.on('exit', () => {
      for (const [id, waiter] of pending) {
        pending.delete(id);
        waiter.reject(new Error('Utility child stopped'));
      }
      if (!ready) {
        clearTimeout(startTimer);
        reject(new Error('Utility child stopped before it started'));
      }
    });
  });
}
