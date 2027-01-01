import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { BrowserService } from '../server/browser';

// Spec file 01 row 60 (AUD-00-267): idle tabs sleep after 900 s, and after 300 s under low system memory.
// The unload pass must use the pressure-aware threshold when the injected pressure signal says so.
let dir: string;
let core: Core;
let browser: BrowserService | undefined;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-pressure-idle-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  browser?.cleanup();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function tabWithPage(id: string, lastUsed: number) {
  core.store.put('browserTabs', { id, agentId: 'a', ephemeral: false, takeover: false } as never);
  const service = browser as BrowserService;
  let closed = false;
  (service as any).pages.set(id, { close: async () => void (closed = true) });
  (service as any).lastUsed.set(id, lastUsed);
  return () => closed;
}

it('keeps a 400 s idle tab awake at normal pressure and unloads it under low memory', async () => {
  let pressure = false;
  browser = new BrowserService(core, undefined, () => pressure);
  const now = 1_000_000;
  const wasClosed = tabWithPage('t1', now - 400_000);
  await browser.unloadIdle(now);
  expect(wasClosed()).toBe(false);
  pressure = true;
  await browser.unloadIdle(now);
  expect(wasClosed()).toBe(true);
});
