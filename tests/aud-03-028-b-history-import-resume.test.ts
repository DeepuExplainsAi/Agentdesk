import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import {
  ensureImportJob,
  setImportState,
  stageTurn,
  stageItem,
  pendingItems,
  markItemsImported,
  resumableImportSessions,
} from '../server/provider-history-import';

// Spec file 03 row "Provider History Imports (3 Tables)" (AUD-03-028), resumable import clause.
// A job is keyed by session and unique on (provider, external id). Its state moves pending, active, complete or
// failed. Staged items and turns are duplicate-free by key. Items not yet imported are what a resume picks up.

it('a job is created pending once per provider and external id', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-import-job-'));
  const store = new Store(dir);
  try {
    const first = ensureImportJob(store.db, { sessionId: 's1', provider: 'codex', externalId: 'ext-1', now: 1 });
    expect(first).toEqual({ sessionId: 's1', state: 'pending', created: true });
    const again = ensureImportJob(store.db, { sessionId: 's2', provider: 'codex', externalId: 'ext-1', now: 2 });
    expect(again).toEqual({ sessionId: 's1', state: 'pending', created: false });
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the job state moves pending, active, complete, and refuses other moves', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-import-state-'));
  const store = new Store(dir);
  try {
    ensureImportJob(store.db, { sessionId: 's1', provider: 'codex', externalId: 'ext-1', now: 1 });
    expect(() => setImportState(store.db, 's1', 'complete', 2)).toThrow();
    setImportState(store.db, 's1', 'active', 2);
    setImportState(store.db, 's1', 'complete', 3);
    expect(() => setImportState(store.db, 's1', 'active', 4)).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('staged items are duplicate-free, and a resume picks up only the items not yet imported', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-import-resume-'));
  const store = new Store(dir);
  try {
    ensureImportJob(store.db, { sessionId: 's1', provider: 'codex', externalId: 'ext-1', now: 1 });
    expect(stageItem(store.db, 's1', 't1', 'k1', 0, '{"type":"text"}')).toBe(true);
    expect(stageItem(store.db, 's1', 't1', 'k1', 0, '{"type":"text"}')).toBe(false);
    stageItem(store.db, 's1', 't1', 'k2', 1, '{"type":"tool"}');
    stageItem(store.db, 's1', 't2', 'k3', 0, '{"type":"text"}');
    expect(pendingItems(store.db, 's1', 10).map((i) => i.itemKey)).toEqual(['k1', 'k2', 'k3']);
    expect(markItemsImported(store.db, 's1', [{ turnId: 't1', itemKey: 'k1' }, { turnId: 't1', itemKey: 'k2' }])).toBe(2);
    expect(pendingItems(store.db, 's1', 10).map((i) => i.itemKey)).toEqual(['k3']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('staged turns upsert by session and turn, and the complete flag is 0 or 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-import-turns-'));
  const store = new Store(dir);
  try {
    ensureImportJob(store.db, { sessionId: 's1', provider: 'codex', externalId: 'ext-1', now: 1 });
    stageTurn(store.db, 's1', 't1', { status: 'running', startedEpoch: 100, complete: false });
    stageTurn(store.db, 's1', 't1', { status: 'completed', startedEpoch: 100, complete: true });
    const row = store.db.prepare("SELECT turn_status, complete FROM provider_history_staging_turns WHERE session_id='s1' AND turn_id='t1'").get();
    expect(row).toEqual({ turn_status: 'completed', complete: 1 });
    expect(() => stageTurn(store.db, 's1', 't2', { status: 'completed', startedEpoch: -1, complete: true })).toThrow();
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('lists the sessions that still have an unfinished import', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-import-list-'));
  const store = new Store(dir);
  try {
    ensureImportJob(store.db, { sessionId: 's1', provider: 'codex', externalId: 'ext-1', now: 1 });
    ensureImportJob(store.db, { sessionId: 's2', provider: 'codex', externalId: 'ext-2', now: 1 });
    setImportState(store.db, 's2', 'active', 2);
    setImportState(store.db, 's2', 'complete', 3);
    ensureImportJob(store.db, { sessionId: 's3', provider: 'codex', externalId: 'ext-3', now: 1 });
    setImportState(store.db, 's3', 'active', 2);
    expect(resumableImportSessions(store.db)).toEqual(['s1', 's3']);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
