import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentDbSupervisor } from '../server/agent-db-supervisor';
import { runAgentQuery } from '../server/agent-query';

// Spec file 01 section 4.1: the agent database host runs queries under the query caps and the per-tenant supervisor.
let dir: string;
let supervisor: AgentDbSupervisor;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-agent-query-'));
  supervisor = new AgentDbSupervisor();
});
afterEach(() => {
  supervisor.closeAll();
  rmSync(dir, { recursive: true, force: true });
});

it('runs writes and reads against a tenant database and returns the rows', () => {
  const path = join(dir, 'tenant-a.db');
  runAgentQuery(supervisor, path, 'CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT)', []);
  runAgentQuery(supervisor, path, 'INSERT INTO notes (body) VALUES (?)', ['first']);
  const out = runAgentQuery(supervisor, path, 'SELECT body FROM notes', []);
  expect(out.rows).toEqual([{ body: 'first' }]);
  expect(out.truncated).toBe(false);
});

it('refuses a query over the SQL length cap before it reaches the database', () => {
  const path = join(dir, 'tenant-b.db');
  expect(() => runAgentQuery(supervisor, path, 'SELECT 1 -- ' + 'x'.repeat(20000), [])).toThrow(
    /too long/,
  );
  expect(supervisor.isOpen(path)).toBe(false);
});

it('refuses more than 100 bound parameters', () => {
  const path = join(dir, 'tenant-c.db');
  expect(() =>
    runAgentQuery(
      supervisor,
      path,
      'SELECT ?',
      Array.from({ length: 101 }, () => 1),
    ),
  ).toThrow(/parameters/);
});

it('caps returned rows at 500 and reports the truncation', () => {
  const path = join(dir, 'tenant-d.db');
  runAgentQuery(supervisor, path, 'CREATE TABLE n (v INTEGER)', []);
  runAgentQuery(
    supervisor,
    path,
    'WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM c WHERE x<600) INSERT INTO n SELECT x FROM c',
    [],
  );
  const out = runAgentQuery(supervisor, path, 'SELECT v FROM n', []);
  expect(out.rows.length).toBe(500);
  expect(out.truncated).toBe(true);
});
