// Spec file 04 (AUD-04-026-C): a read-only verification worker inspects a database on its own thread.
// It opens the file read-only and runs quick_check. The parent stops the worker at 5,000 ms.
import { Worker } from 'node:worker_threads';
import { PublicError } from './public-error';
import { causeChain, markDamaged } from './damaged-database';

export const VERIFY_TIMEOUT_MS = 5000;

export type VerifyResult = { ok: boolean; problems: string[] };

const DEFAULT_SCRIPT = `
const { workerData, parentPort } = require('node:worker_threads');
const { DatabaseSync } = require('node:sqlite');
try {
  const db = new DatabaseSync(workerData.path, { readOnly: true });
  const rows = db.prepare('PRAGMA quick_check').all();
  db.close();
  const problems = rows.map((row) => String(Object.values(row)[0])).filter((text) => text !== 'ok');
  parentPort.postMessage({ ok: problems.length === 0, problems });
} catch (error) {
  parentPort.postMessage({ ok: false, problems: [String(error && error.message)] });
}
`;

export function verifyDatabase(
  path: string,
  options: { timeoutMs?: number; script?: string } = {},
): Promise<VerifyResult> {
  return new Promise<VerifyResult>((resolve, reject) => {
    const worker = new Worker(options.script ?? DEFAULT_SCRIPT, { eval: true, workerData: { path } });
    const timer = setTimeout(() => {
      void worker.terminate();
      reject(new PublicError('Database verification timed out'));
    }, options.timeoutMs ?? VERIFY_TIMEOUT_MS);
    worker.once('message', (result: VerifyResult) => {
      clearTimeout(timer);
      void worker.terminate();
      resolve(result);
    });
    worker.once('error', (error) => {
      clearTimeout(timer);
      void worker.terminate();
      resolve({ ok: false, problems: causeChain(error) });
    });
  });
}

// AUD-04-026-D: a failed check marks the database damaged, so recovery flows refuse to overwrite it.
export async function diagnoseDatabase(dataDir: string, path: string): Promise<VerifyResult> {
  const report = await verifyDatabase(path);
  if (!report.ok) markDamaged(dataDir, 'corrupt');
  return report;
}
