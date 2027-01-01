import { fork, type ChildProcess } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { capResult } from './result-caps';
import { STATEMENT_DEADLINE_MS } from './execution-timing';

export const DB_HOST_MAX_ROWS = 200;
const QUERY_TIMEOUT_MS = STATEMENT_DEADLINE_MS;

export type StructuredQuery = {
  collection: string;
  limit: number;
  filter?: Record<string, string | number | boolean>;
};

/** Starts the isolated database host and returns a client for structured reads. */
export async function startDbSupervisor(options: { dbPath: string; allowed: string[] }) {
  const child: ChildProcess = fork(fileURLToPath(new URL('./db-host.mjs', import.meta.url)), [
    options.dbPath,
    JSON.stringify(options.allowed),
  ], { stdio: ['ignore', 'ignore', 'ignore', 'ipc'], execArgv: [] });
  const pending = new Map<number, { resolve: (rows: unknown[]) => void; reject: (e: Error) => void; timer: NodeJS.Timeout }>();
  let nextId = 1;
  child.on('message', (message: any) => {
    const waiter = pending.get(message?.id);
    if (!waiter) return;
    pending.delete(message.id);
    clearTimeout(waiter.timer);
    if (message.ok) waiter.resolve(message.rows);
    else waiter.reject(new Error(String(message.error || 'Query failed')));
  });
  const failAll = (error: Error) => {
    for (const [id, waiter] of pending) {
      clearTimeout(waiter.timer);
      waiter.reject(error);
      pending.delete(id);
    }
  };
  child.on('exit', () => failAll(new Error('Database host stopped')));
  const sendQuery = (request: StructuredQuery): Promise<unknown[]> => {
      if (!child.connected) return Promise.reject(new Error('Database host stopped'));
      if (!Number.isInteger(request.limit) || request.limit < 1 || request.limit > DB_HOST_MAX_ROWS)
        return Promise.reject(new Error('Row limit must be 1 to 200'));
      const id = nextId++;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error('Database query timed out'));
        }, QUERY_TIMEOUT_MS);
        pending.set(id, { resolve, reject, timer });
        child.send({ id, request });
      });
  };
  /** Rows capped at 500 rows and 256,000 bytes (truncated flag set); a cell over 2,000 characters refuses the query. */
  const queryWithMeta = async (request: StructuredQuery): Promise<{ rows: unknown[]; truncated: boolean }> => {
    const capped = capResult((await sendQuery(request)) as Record<string, unknown>[]);
    if (!capped.ok) throw new Error('Result cell is over 2,000 characters; the query is refused');
    return { rows: capped.rows, truncated: capped.truncated };
  };
  return {
    queryWithMeta,
    query: (request: StructuredQuery): Promise<unknown[]> => queryWithMeta(request).then((r) => r.rows),
    close(): Promise<void> {
      return new Promise((resolve) => {
        if (child.exitCode !== null || child.signalCode !== null) return resolve();
        child.once('exit', () => resolve());
        child.disconnect();
        setTimeout(() => child.kill(), 1000).unref();
      });
    },
  };
}
