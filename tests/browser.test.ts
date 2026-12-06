import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Routines } from '../server/routines';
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

it('blocks page, subresource and WebSocket requests to private hosts before they reach the network', async () => {
  const { createServer } = await import('node:http');
  let hits = 0;
  const fixture = createServer((_req, res) => {
    hits++;
    res.end('private');
  });
  await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
  const dir = mkdtempSync(join(tmpdir(), 'ad-browser-network-'));
  const c = new Core(new Store(dir));
  const browser = new BrowserService(c);
  try {
    const a = await c.execute('agent.create', { name: 'A' });
    const tab = await c.execute('browser.open', { agentId: a.id });
    const page = await browser.page(tab.id);
    const url = `http://127.0.0.1:${(fixture.address() as any).port}/private`;
    const fetched = await page.evaluate(async (url) => {
      try {
        await fetch(url);
        return true;
      } catch {
        return false;
      }
    }, url);
    expect(fetched).toBe(false);
    const socket = await page.evaluate(
      (url) =>
        new Promise<string>((resolve) => {
          const socket = new WebSocket(url.replace('http:', 'ws:'));
          socket.onclose = () => resolve('blocked');
          socket.onerror = () => resolve('blocked');
          socket.onopen = () => resolve('opened');
        }),
      url,
    );
    expect(socket).toBe('blocked');
    await expect(c.execute('browser.navigate', { id: tab.id, url })).rejects.toThrow(
      'could not be reached',
    );
    expect(hits).toBe(0);
  } finally {
    await browser.close();
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
    await new Promise<void>((resolve) => fixture.close(() => resolve()));
  }
}, 30000);

it('records real typing/clicks, replays an edited local lesson and encrypts browser-state snapshots', async () => {
  const { Secrets } = await import('../server/secrets');
  const dir = mkdtempSync(join(tmpdir(), 'ad-teach-'));
  const c = new Core(new Store(dir));
  const secrets = new Secrets(c.store);
  const routines = new Routines(c);
  const browser = new BrowserService(c, secrets);
  try {
    const a = await c.execute('agent.create', { name: 'Teacher' });
    const tab = await c.execute('browser.open', { agentId: a.id });
    const page = await browser.page(tab.id);
    await c.execute('browser.teach', { id: tab.id, recording: true });
    const refs = await c.execute('browser.snapshot', { id: tab.id });
    await c.execute('browser.action', {
      id: tab.id,
      kind: 'type',
      ref: refs.find((r: any) => r.tag === 'input').ref,
      text: 'round seven lesson',
    });
    await c.execute('browser.action', {
      id: tab.id,
      kind: 'click',
      ref: refs.find((r: any) => r.tag === 'button').ref,
    });
    const recorded = await c.execute('browser.teach', { id: tab.id, recording: false });
    expect(recorded.steps.map((s: any) => s.kind)).toEqual(['type', 'click']);
    const lesson = await c.execute('browser.lesson', {
      name: 'Fixture lesson',
      agentId: a.id,
      tabId: tab.id,
      steps: recorded.steps,
    });
    expect((await c.execute('browser.replay', { id: lesson.id, tabId: tab.id })).steps).toBe(2);
    expect(await page.locator('input').inputValue()).toBe('round seven lesson');
    expect(
      c.snapshot().routines.find((r) => (r as any).browserLessonId === lesson.id)?.enabled,
    ).toBe(false);
    await c.execute('browser.lesson', {
      id: lesson.id,
      name: 'Edited lesson',
      agentId: a.id,
      tabId: tab.id,
      steps: [{ kind: 'click', selector: '#missing' }],
    });
    await expect(c.execute('browser.replay', { id: lesson.id, tabId: tab.id })).rejects.toThrow(
      'target changed',
    );
    await page
      .context()
      .addCookies([
        { name: 'fixture', value: 'not-plaintext-state', domain: 'example.test', path: '/' },
      ]);
    await c.execute('browser.profile', { agentId: a.id, action: 'save' });
    expect(JSON.stringify(c.store.all('secrets'))).not.toContain('not-plaintext-state');
    await c.execute('browser.profile', { agentId: a.id, action: 'restore' });
    await expect((await browser.context(a.id)).cookies()).resolves.toContainEqual(
      expect.objectContaining({ name: 'fixture', value: 'not-plaintext-state' }),
    );
    await c.execute('browser.profile', { agentId: a.id, action: 'delete' });
    expect(await c.execute('browser.profile', { agentId: a.id, action: 'status' })).toEqual({
      saved: false,
    });
  } finally {
    await browser.close();
    c.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
}, 30000);
