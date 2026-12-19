// Isolated database host (spec file 00, row 218). Runs as a child process; it answers structured reads only.
// Argument 1: database path. Argument 2: JSON array of allow-listed collection names. No raw SQL is accepted.
import { DatabaseSync } from 'node:sqlite';

const MAX_ROWS = 200;
const FIELD = /^[A-Za-z][A-Za-z0-9_]{0,60}$/;
const dbPath = process.argv[2];
const allowed = new Set(JSON.parse(process.argv[3] || '[]'));
const db = new DatabaseSync(dbPath, { readOnly: true });
const select = db.prepare('SELECT data FROM documents WHERE collection = ? ORDER BY id');

function run(request) {
  const collection = String(request.collection ?? '');
  if (!allowed.has(collection)) throw new Error('Collection is not available');
  const limit = Number(request.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_ROWS) throw new Error('Row limit must be 1 to 200');
  const filter = request.filter ?? {};
  for (const [field, value] of Object.entries(filter)) {
    if (!FIELD.test(field) || (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean'))
      throw new Error('Filter is not allowed');
  }
  const rows = [];
  for (const row of select.all(collection)) {
    const doc = JSON.parse(row.data);
    if (Object.entries(filter).every(([field, value]) => doc[field] === value)) {
      rows.push(doc);
      if (rows.length === limit) break;
    }
  }
  return rows;
}

process.on('message', (message) => {
  try {
    process.send({ id: message.id, ok: true, rows: run(message.request || {}) });
  } catch (error) {
    process.send({ id: message.id, ok: false, error: error instanceof Error ? error.message : 'Query failed' });
  }
});
process.on('disconnect', () => {
  db.close();
  process.exit(0);
});
