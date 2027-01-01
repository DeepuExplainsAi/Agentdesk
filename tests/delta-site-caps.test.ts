import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerWebFeatures } from '../server/web-features';
import { stopProcesses } from '../server/safe-mode';

// 0.96.7 delta (DLT-MOD-03): hosted static site caps are 10 MB total and 10 MB per file, 20 files maximum,
// 10 active sites, and a 30-day expiration.
let core: Core, dir: string, features: ReturnType<typeof registerWebFeatures>, agentId: string;
const DAY = 86_400_000;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-site-caps-'));
  core = new Core(new Store(dir));
  features = registerWebFeatures(core, new Secrets(core.store));
  agentId = (await core.execute('agent.create', { name: 'Publisher' })).id;
});
afterEach(() => {
  stopProcesses();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});
const bytes = (n: number) => 'a'.repeat(n);
const publish = (files: { path: string; content: string }[], id?: string) =>
  core.execute('site.publish', { name: 'Site', agentId, files, ...(id ? { id } : {}) });

it('accepts up to 10 MB total and refuses one byte more', async () => {
  await publish([
    { path: 'index.html', content: bytes(5_000_000) },
    { path: 'big.txt', content: bytes(5_000_000) },
  ]);
  await expect(
    publish([
      { path: 'index.html', content: bytes(5_000_000) },
      { path: 'big.txt', content: bytes(5_000_001) },
    ]),
  ).rejects.toThrow('10MB');
});

it('refuses a single file over 10 MB', async () => {
  await expect(publish([{ path: 'index.html', content: bytes(10_000_001) }])).rejects.toThrow('10MB');
});

it('allows 20 files and refuses 21', async () => {
  const files = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ path: i === 0 ? 'index.html' : `f${i}.txt`, content: 'x' }));
  await publish(files(20));
  // The contract refuses 21 items before the handler runs; either message names the limit of 20.
  await expect(publish(files(21))).rejects.toThrow('20');
});

it('allows 10 active sites and refuses an 11th new site', async () => {
  for (let i = 0; i < 10; i++) await publish([{ path: 'index.html', content: 'x' }]);
  await expect(publish([{ path: 'index.html', content: 'x' }])).rejects.toThrow('10 active sites');
});

it('a site expires 30 days after publishing and stops serving', async () => {
  const start = 1_700_000_000_000;
  const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
  const site = await publish([{ path: 'index.html', content: 'hello' }]);
  expect(features.site(site.token, 'index.html').content).toBe('hello');
  clock.mockReturnValue(start + 30 * DAY);
  expect(() => features.site(site.token, 'index.html')).toThrow('unavailable');
});
