import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { BrowserService } from '../server/browser';

it('two agents tabs have their own partition: a cookie set in one tab is not visible in the other', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-partition-'));
  const c = new Core(new Store(dir));
  const browser = new BrowserService(c);
  try {
    const a = await c.execute('agent.create', { name: 'Ada' });
    const b = await c.execute('agent.create', { name: 'Ben' });
    const tabA = await c.execute('browser.open', { agentId: a.id });
    const tabB = await c.execute('browser.open', { agentId: b.id });
    expect(tabA.id).not.toBe(tabB.id);
    const contextA = await browser.context(a.id);
    const contextB = await browser.context(b.id);
    expect(contextA).not.toBe(contextB);
    await contextA.addCookies([
      { name: 'session', value: 'alpha-only', url: 'https://portal.example.test/' },
    ]);
    expect((await contextA.cookies()).map((x) => x.name)).toContain('session');
    expect((await contextB.cookies()).map((x) => x.name)).not.toContain('session');
    expect(browser.contexts.size).toBe(2);
    await c.execute('browser.close', { id: tabA.id });
    await c.execute('browser.close', { id: tabB.id });
  } finally {
    await browser.close();
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
