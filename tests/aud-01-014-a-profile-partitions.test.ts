import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { BrowserService } from '../server/browser';
import { profileIdForName, PROFILE_ID_PATTERN } from '../server/browser-partitions';

// Spec file 01 row 42 (AUD-01-014), slice A: each named browser profile maps to its own partition under a 32-character hex
// identifier. The identifier is derived from the name, so two agents that pick the same profile name share one partition,
// and different names never share one. Storage saved under the older key (profile:<name>) is still read as a fallback.
const fresh = () => {
  const c = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-014a-'))));
  return { c, browser: new BrowserService(c) };
};

it('a profile identifier is 32 lowercase hex characters and stable for a name', () => {
  const id = profileIdForName('Work');
  expect(id).toMatch(PROFILE_ID_PATTERN);
  expect(profileIdForName('Work')).toBe(id);
  expect(profileIdForName('Home')).not.toBe(id);
  expect(() => profileIdForName('')).toThrow(/name/i);
});

it('two agents on the same named profile share one partition; another name gets its own', async () => {
  const { c, browser } = fresh();
  const a = await c.execute('agent.create', { name: 'Ada' });
  const b = await c.execute('agent.create', { name: 'Ben' });
  const d = await c.execute('agent.create', { name: 'Dee' });
  await c.execute('browser.session', { agentId: a.id, mode: 'named', name: 'Work' });
  await c.execute('browser.session', { agentId: b.id, mode: 'named', name: 'Work' });
  await c.execute('browser.session', { agentId: d.id, mode: 'named', name: 'Home' });
  const keyA = browser.contextKey(a.id);
  expect(keyA).toBe('profile:' + profileIdForName('Work'));
  expect(browser.contextKey(b.id)).toBe(keyA);
  expect(browser.contextKey(d.id)).not.toBe(keyA);
});

it('the storage keys read for a named profile are the new key first, then the legacy name key', async () => {
  const { c, browser } = fresh();
  const a = await c.execute('agent.create', { name: 'Ada' });
  await c.execute('browser.session', { agentId: a.id, mode: 'named', name: 'Work' });
  expect(browser.profileStorageKeys(a.id)).toEqual([
    'browser-profile-profile:' + profileIdForName('Work'),
    'browser-profile-profile:Work',
  ]);
});
