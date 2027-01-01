import { it, expect, beforeEach, afterEach } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentDbSupervisor, AGENT_DB_LIMITS } from '../server/agent-db-supervisor';

// Spec file 01 section 4.1 (Agent Shared Database Host) for row 045: an LRU of at most 8 open database files,
// schema version 1, trusted schema OFF, a 65,536-page maximum and a 2,000 ms busy wait.
let dir: string;
let supervisor: AgentDbSupervisor;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-agent-db-'));
  supervisor = new AgentDbSupervisor();
});
afterEach(() => {
  supervisor.closeAll();
  rmSync(dir, { recursive: true, force: true });
});

it('declares the spec limits', () => {
  expect(AGENT_DB_LIMITS).toEqual({
    maxOpen: 8,
    maxPages: 65536,
    busyTimeoutMs: 2000,
    schemaVersion: 1,
  });
});

it('keeps at most 8 database files open and closes the least recently used one', () => {
  const paths = Array.from({ length: 9 }, (_, i) => join(dir, `agent-${i}.db`));
  for (const path of paths) supervisor.get(path);
  expect(supervisor.openCount).toBe(8);
  expect(supervisor.isOpen(paths[0])).toBe(false);
  expect(supervisor.isOpen(paths[8])).toBe(true);
});

it('reuses an open file and moves it to most recently used', () => {
  const paths = Array.from({ length: 8 }, (_, i) => join(dir, `lru-${i}.db`));
  for (const path of paths) supervisor.get(path);
  supervisor.get(paths[0]);
  supervisor.get(join(dir, 'lru-extra.db'));
  expect(supervisor.isOpen(paths[0])).toBe(true);
  expect(supervisor.isOpen(paths[1])).toBe(false);
});

it('applies trusted schema OFF, the page maximum, the busy timeout and schema version 1', () => {
  const db = supervisor.get(join(dir, 'config.db'));
  expect(db.prepare('PRAGMA trusted_schema').get()).toEqual({ trusted_schema: 0 });
  expect(db.prepare('PRAGMA max_page_count').get()).toEqual({ max_page_count: 65536 });
  expect(db.prepare('PRAGMA busy_timeout').get()).toEqual({ timeout: 2000 });
  expect(db.prepare('PRAGMA user_version').get()).toEqual({ user_version: 1 });
});

it('refuses to open a database whose schema version is not 1', () => {
  const path = join(dir, 'future.db');
  const raw = new DatabaseSync(path);
  raw.exec('PRAGMA user_version = 2');
  raw.close();
  expect(() => supervisor.get(path)).toThrow(/schema version/);
});
