import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { BrowserService } from '../server/browser';

// Proof test (passes on first run; the selector predates this turn): each agent has a dedicated browser context by default;
// the shared selector makes every agent use one shared context; a named selector uses its own partition. Spec file 01 row 42
// and the dedicated versus shared selector in the section 3 list.
it('dedicated, shared and named selectors give distinct, correct context keys', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-sel-'));
  const core = new Core(new Store(dir));
  const browser = new BrowserService(core);
  try {
    const a = await core.execute('agent.create', { name: 'Ada' });
    const b = await core.execute('agent.create', { name: 'Ben' });
    expect(browser.contextKey(a.id)).toBe(a.id);
    expect(browser.contextKey(b.id)).not.toBe(browser.contextKey(a.id));
    await core.execute('browser.session', { agentId: a.id, mode: 'shared' });
    await core.execute('browser.session', { agentId: b.id, mode: 'shared' });
    expect(browser.contextKey(a.id)).toBe('shared');
    expect(browser.contextKey(b.id)).toBe('shared');
    await core.execute('browser.session', { agentId: b.id, mode: 'named', name: 'Work' });
    expect(browser.contextKey(b.id)).toMatch(/^profile:[0-9a-f]{32}$/);
    expect(browser.contextKey(a.id)).toBe('shared');
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
