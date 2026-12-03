import { it, expect } from 'vitest';
import { nextOccurrence, Routines } from '../server/routines';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
it('calculates all recurring schedule types with timezone support', () => {
  const now = Date.parse('2026-12-03T00:00:00Z');
  for (const kind of ['hourly', 'daily', 'weekly', 'monthly', 'yearly', 'cron'] as const) {
    expect(
      nextOccurrence(
        { kind, time: '09:00', cron: '0 9 * * 1-5', timezone: 'Asia/Kolkata', startAt: now },
        now,
      ),
    ).toBeGreaterThan(now);
  }
  expect(
    new Date(
      nextOccurrence({ kind: 'daily', time: '09:00', cron: '', timezone: 'Asia/Kolkata' }, now),
    ).toISOString(),
  ).toBe('2026-12-03T03:30:00.000Z');
  expect(() =>
    nextOccurrence({ kind: 'cron', time: '09:00', cron: 'bad', timezone: 'UTC' }, now),
  ).toThrow('cron');
  expect(() =>
    nextOccurrence({ kind: 'daily', time: '09:00', cron: '', timezone: 'not-a-zone' }, now),
  ).toThrow('timezone');
});
it('runs due one-shot routines exactly once and honors pause', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-routines-'));
  const c = new Core(new Store(dir));
  const scheduler = new Routines(c);
  try {
    const a = await c.execute('agent.create', { name: 'Ada' });
    const now = Date.now();
    const r = await c.execute('routine.save', {
      name: 'Once',
      agentId: a.id,
      prompt: 'Brief me',
      kind: 'once',
      time: '09:00',
      timezone: 'UTC',
      startAt: now + 10000,
    });
    scheduler.tick(now + 20000);
    scheduler.tick(now + 30000);
    expect(c.snapshot().deliveries).toHaveLength(1);
    expect(c.store.get<any>('routines', r.id).enabled).toBe(false);
    const paused = await c.execute('routine.save', {
      name: 'Paused',
      agentId: a.id,
      prompt: 'No',
      kind: 'once',
      time: '09:00',
      timezone: 'UTC',
      startAt: now + 10000,
      enabled: false,
    });
    scheduler.tick(now + 40000);
    expect(c.snapshot().deliveries).toHaveLength(1);
  } finally {
    scheduler.close();
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
