import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';

// Spec file 03 row "Agent Usage Metering (4 Tables)" (AUD-03-036). Composite primary keys per agent and identifier.
// Activity: session, turn, provider, model, activity kind (turn, user, assistant), occurred timestamp.
// Usage records: token breakdown JSON, estimated cost USD (real), rate basis, occurred and recorded timestamps.
// Usage checkpoints: cumulative token JSON counters.
// Skill loads: skill name (1 to 128 characters), token count (>= 0), estimated cost USD (>= 0), occurred timestamp.
// Dual date-range indexes on (agent, occurred) and on occurred alone, for the off-thread usage worker.

const pkCols = (store: Store, table: string) =>
  (store.db.prepare(`PRAGMA table_info('${table}')`).all() as Array<{ name: string; pk: number }>)
    .filter((c) => c.pk > 0)
    .sort((a, b) => a.pk - b.pk)
    .map((c) => c.name);

it('migration 30 creates the four tables with their composite keys and date-range indexes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-'));
  const store = new Store(dir);
  try {
    expect(pkCols(store, 'agent_usage_activity')).toEqual(['agent_id', 'activity_id']);
    expect(pkCols(store, 'agent_usage_records')).toEqual(['agent_id', 'record_id']);
    expect(pkCols(store, 'agent_usage_checkpoints')).toEqual(['agent_id', 'counter_id']);
    expect(pkCols(store, 'agent_skill_loads')).toEqual(['agent_id', 'load_id']);
    const idx = store.db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name LIKE 'agent_%usage%' OR name LIKE 'agent_skill_loads%'").all().map((r: any) => r.name as string);
    expect(idx).toEqual(expect.arrayContaining([
      'agent_usage_activity_agent_time', 'agent_usage_activity_time',
      'agent_usage_records_agent_time', 'agent_usage_records_time',
      'agent_skill_loads_agent_time', 'agent_skill_loads_time',
    ]));
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=30').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('activity rows take only turn, user or assistant kinds, and the key is per agent', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-activity-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(
      'INSERT INTO agent_usage_activity(agent_id, activity_id, session_id, turn_id, provider, model, activity_kind, occurred_at) VALUES (?,?,?,?,?,?,?,?)',
    );
    insert.run('a1', 'act1', 's1', 't1', 'codex', 'm1', 'turn', '2026-01-01T00:00:00Z');
    insert.run('a2', 'act1', 's2', 't2', 'codex', 'm1', 'assistant', '2026-01-01T00:00:00Z');
    expect(() => insert.run('a1', 'act1', 's1', 't1', 'codex', 'm1', 'user', '2026-01-01T00:00:01Z')).toThrow();
    expect(() => insert.run('a1', 'act2', 's1', 't1', 'codex', 'm1', 'system', '2026-01-01T00:00:01Z')).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('usage records keep valid token JSON, a real cost, and both timestamps', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-records-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(
      'INSERT INTO agent_usage_records(agent_id, record_id, token_breakdown_json, estimated_cost_usd, rate_basis, occurred_at, recorded_at) VALUES (?,?,?,?,?,?,?)',
    );
    insert.run('a1', 'r1', '{"input":10,"output":5}', 0.0021, 'per-1k', '2026-01-01T00:00:00Z', '2026-01-01T00:00:02Z');
    expect(() => insert.run('a1', 'r2', 'not json', 0.1, 'per-1k', '2026-01-01T00:00:00Z', '2026-01-01T00:00:02Z')).toThrow();
    expect(() => insert.run('a1', 'r1', '{}', 0.1, 'per-1k', '2026-01-01T00:00:00Z', '2026-01-01T00:00:02Z')).toThrow();
    const row = store.db.prepare("SELECT estimated_cost_usd AS c FROM agent_usage_records WHERE record_id = 'r1'").get() as { c: number };
    expect(row.c).toBeCloseTo(0.0021);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('checkpoints keep cumulative JSON counters per agent and counter', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-cp-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare('INSERT INTO agent_usage_checkpoints(agent_id, counter_id, cumulative_tokens_json) VALUES (?,?,?)');
    insert.run('a1', 'c1', '{"input":100}');
    insert.run('a2', 'c1', '{"input":7}');
    expect(() => insert.run('a1', 'c2', 'nope')).toThrow();
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_usage_checkpoints').get() as { n: number };
    expect(n.n).toBe(2);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('skill loads keep a 1 to 128 character name, and non-negative token count and cost', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-skill-'));
  const store = new Store(dir);
  try {
    const insert = store.db.prepare(
      'INSERT INTO agent_skill_loads(agent_id, load_id, skill_name, token_count, estimated_cost_usd, occurred_at) VALUES (?,?,?,?,?,?)',
    );
    insert.run('a1', 'l1', 'x'.repeat(128), 0, 0, '2026-01-01T00:00:00Z');
    expect(() => insert.run('a1', 'l2', '', 1, 0, '2026-01-01T00:00:00Z')).toThrow();
    expect(() => insert.run('a1', 'l3', 'x'.repeat(129), 1, 0, '2026-01-01T00:00:00Z')).toThrow();
    expect(() => insert.run('a1', 'l4', 'ok', -1, 0, '2026-01-01T00:00:00Z')).toThrow();
    expect(() => insert.run('a1', 'l5', 'ok', 1, -0.01, '2026-01-01T00:00:00Z')).toThrow();
    const n = store.db.prepare('SELECT COUNT(*) AS n FROM agent_skill_loads').get() as { n: number };
    expect(n.n).toBe(1);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('an older database gains the four usage tables on open', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-old-'));
  let store = new Store(dir);
  store.db.exec('DROP TABLE IF EXISTS agent_routine_runs; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=33; DROP TABLE IF EXISTS agent_routine_schedules; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=32; DROP TABLE IF EXISTS agent_memory_search; DROP TABLE IF EXISTS agent_memory_selections; DROP TABLE IF EXISTS agent_memories; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version=31; DROP TABLE IF EXISTS agent_usage_activity; DROP TABLE IF EXISTS agent_usage_records; DROP TABLE IF EXISTS agent_usage_checkpoints; DROP TABLE IF EXISTS agent_skill_loads; DROP TABLE IF EXISTS browser_profile_links; DROP TABLE IF EXISTS browser_proxies; DROP TABLE IF EXISTS browser_profiles; DROP TRIGGER IF EXISTS thread_projection_title_insert; DROP TRIGGER IF EXISTS thread_projection_title_update; DROP TRIGGER IF EXISTS thread_projection_title_delete; DROP TABLE IF EXISTS thread_title_search; DROP TABLE IF EXISTS thread_title_search_map; DELETE FROM migrations WHERE version IN (34,35); DELETE FROM migrations WHERE version = 30;');
  store.close();
  store = new Store(dir);
  try {
    expect(store.db.prepare("SELECT name FROM sqlite_master WHERE name='agent_skill_loads'").get()).toBeDefined();
    expect(store.db.prepare('SELECT version FROM migrations WHERE version=30').get()).toBeDefined();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
