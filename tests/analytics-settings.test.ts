import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerSettings } from '../server/settings';

// The Settings control reads this status. Before opt-in nothing is stored; with no transport
// configured the status says so, and the screen shows that one line instead of a "sent" state.
let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-analytics-settings-'));
  core = new Core(new Store(dir));
  registerSettings(core);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('status before opt-in: off, zero accounts, no transport, nothing stored', async () => {
  const status = await core.execute('analytics.status', {});
  expect(status.optIn).toBe(false);
  expect(status.productNumber).toBe(0);
  expect(status.transport).toBe('not configured');
  expect(status.installId).toBeUndefined();
  expect(core.store.get('analytics', 'install')).toBeUndefined();
});

it('opting in turns the control on; still no transport, so the status never claims a send', async () => {
  await core.execute('analytics.optIn', { optIn: true });
  const status = await core.execute('analytics.status', {});
  expect(status.optIn).toBe(true);
  expect(status.transport).toBe('not configured');
  expect(status.installId).toMatch(/^[0-9a-f-]{36}$/);
  expect(status).not.toHaveProperty('sent');
});
