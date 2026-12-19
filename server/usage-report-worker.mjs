// Usage aggregation worker (spec file 00, row 225). Plain ESM for the worker thread; read-only.
import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';

try {
  const db = new DatabaseSync(workerData.path, { readOnly: true });
  try {
    // Spec file 01, section 8.9 row 4: a 5,000 ms timeout on the dedicated read-only connection.
    db.exec('PRAGMA busy_timeout = 5000');
    const busyTimeoutMs = Number(db.prepare('PRAGMA busy_timeout').get()?.timeout ?? 0);
    const rows = db
      .prepare('SELECT agent_id, data FROM deliveries WHERE created_at >= ? AND created_at <= ?')
      .all(workerData.since, workerData.until);
    const totals = new Map();
    for (const row of rows) {
      const doc = JSON.parse(row.data);
      const entry = totals.get(row.agent_id) || { agentId: row.agent_id, turns: 0, tokens: 0, cost: 0 };
      entry.turns++;
      entry.tokens += (doc.usage?.promptTokens ?? 0) + (doc.usage?.completionTokens ?? 0);
      entry.cost += doc.usage?.cost ?? 0;
      totals.set(row.agent_id, entry);
    }
    parentPort.postMessage({ ok: true, report: [...totals.values()], busyTimeoutMs });
  } finally {
    db.close();
  }
} catch {
  parentPort.postMessage({ ok: false });
}
