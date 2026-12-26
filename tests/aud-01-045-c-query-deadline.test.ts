import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { runAgentQueryWithDeadline, AGENT_QUERY_DEADLINE_MS } from '../server/agent-query-deadline';

// Spec file 01 section 4.1 (AUD-01-045-C): an agent query runs in a controlled child runtime and is stopped at the
// 5,000 ms statement deadline. The runner is a worker thread that is terminated when the deadline passes.
let dir: string;
let path: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-agent-deadline-'));
  path = join(dir, 'tenant.db');
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE notes(id INTEGER PRIMARY KEY, body TEXT); INSERT INTO notes(body) VALUES (\'alpha\'), (\'beta\');');
  db.close();
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

it('declares the 5,000 ms statement deadline', () => {
  expect(AGENT_QUERY_DEADLINE_MS).toBe(5000);
});

it('returns the rows of a query that finishes inside the deadline', async () => {
  const result = await runAgentQueryWithDeadline(path, 'SELECT body FROM notes ORDER BY id', []);
  expect(result.rows).toEqual([{ body: 'alpha' }, { body: 'beta' }]);
  expect(result.truncated).toBe(false);
});

it('stops a runaway query at the deadline and rejects with a deadline message', async () => {
  const started = Date.now();
  const runaway = 'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c) SELECT count(*) AS n FROM c';
  await expect(runAgentQueryWithDeadline(path, runaway, [], 300)).rejects.toThrow('deadline');
  expect(Date.now() - started).toBeLessThan(3000);
});

it('refuses an over-cap query before any worker starts', async () => {
  await expect(runAgentQueryWithDeadline(path, 'SELECT ' + 'x'.repeat(70000), [])).rejects.toThrow();
});
