import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Analytics, type AnalyticsPayload } from '../server/analytics';
import { Core } from '../server/core';
import { registerSettings } from '../server/settings';

let dir: string, store: Store;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-analytics-'));
  store = new Store(dir);
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

// Item 7 (batch 24o): a stated interval (one send per install per day) and a record of what was sent.
it('sends at most one payload per day and records exactly what it sent', () => {
  const sent: AnalyticsPayload[] = [];
  const analytics = new Analytics(store, (p) => sent.push(p));
  analytics.setOptIn(true);
  analytics.turnSucceeded('account-a');
  analytics.turnSucceeded('account-b');
  expect(sent).toHaveLength(1);
  expect(analytics.sentRecord()).toEqual([
    {
      installId: sent[0].installId,
      event: 'turn.success',
      day: sent[0].day,
      sentAt: expect.any(Number),
    },
  ]);
  expect(analytics.status().interval).toBe('once per day per install');
});

it('records nothing and says so when no transport is configured', () => {
  const analytics = new Analytics(store);
  analytics.setOptIn(true);
  analytics.turnSucceeded('account-a');
  expect(analytics.sentRecord()).toEqual([]);
  expect(analytics.status().transport).toBe('not configured');
});

it('shows the interval in the status and the sent record in its own command', async () => {
  const core = new Core(store);
  registerSettings(core);
  const status: any = await core.execute('analytics.status');
  expect(status.interval).toBe('once per day per install');
  expect(status).not.toHaveProperty('sent');
  const record: any = await core.execute('analytics.record');
  expect(record.sent).toEqual([]);
});
