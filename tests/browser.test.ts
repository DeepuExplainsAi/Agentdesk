import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { BrowserService, validateBrowserUrl } from '../server/browser';
it('refuses unsafe browser URL schemes and embedded credentials', () => {
  expect(validateBrowserUrl('example.com')).toBe('https://example.com/');
  expect(() => validateBrowserUrl('file:///etc/passwd')).toThrow();
  expect(() => validateBrowserUrl('https://user:pass@example.com')).toThrow();
});
it('opens Chromium, captures refs, types into the page and respects takeover', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-browser-'));
  const c = new Core(new Store(dir));
  const browser = new BrowserService(c);
  try {
    const a = await c.execute('agent.create', { name: 'Ada' });
    const tab = await c.execute('browser.open', { agentId: a.id });
    const concurrentId = tab.id + '-concurrent';
    c.store.put('browserTabs', { ...tab, id: concurrentId });
    const [first, second] = await Promise.all([
      browser.page(concurrentId),
      browser.page(concurrentId),
    ]);
    expect(first).toBe(second);
    expect(browser.contexts.size).toBe(1);
    await c.execute('browser.close', { id: concurrentId });
    const refs = await c.execute('browser.snapshot', { id: tab.id });
    const input = refs.find((r: any) => r.tag === 'input');
    expect(input).toBeTruthy();
    await c.execute('browser.agentAction', {
      id: tab.id,
      kind: 'type',
      ref: input.ref,
      text: 'clarity',
    });
    const button = refs.find((r: any) => r.tag === 'button');
    await c.execute('browser.agentAction', { id: tab.id, kind: 'click', ref: button.ref });
    expect((await c.execute('browser.view', { id: tab.id })).image.length).toBeGreaterThan(1000);
    await c.execute('browser.takeover', { id: tab.id, takeover: true });
    await expect(
      c.execute('browser.agentAction', { id: tab.id, kind: 'click', ref: button.ref }),
    ).rejects.toThrow('blocked');
    await c.execute('browser.close', { id: tab.id });
    expect(c.snapshot().browserTabs).toHaveLength(0);
  } finally {
    await browser.close();
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
