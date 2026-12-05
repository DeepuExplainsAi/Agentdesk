import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import express from 'express';
import type { Server } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Depth } from '../server/depth';
import { Secrets } from '../server/secrets';
import { MailService } from '../server/mail';
import { ExtensionService } from '../server/extension';
import { mailFixture } from './fixtures/mail-server';
import { parsePalette, readPalette } from '../shared/palette';
import { deliveryNotificationAllowed } from '../shared/user-behavior';
import { restoreWindowState, readWindowState, writeWindowState } from '../desktop/window-state';
let dir: string,
  core: Core,
  runtime: Runtime | undefined,
  depth: Depth | undefined,
  server: Server | undefined;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-round11-'));
  core = new Core(new Store(dir));
});
afterEach(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise<void>((r) => server!.close(() => r()));
    server = undefined;
  }
  depth?.close();
  runtime?.close();
  await Promise.all([depth?.settle(), runtime?.settle()]);
  depth = undefined;
  runtime = undefined;
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
const palette = {
  format: 'agentdesk-palette',
  version: 1,
  name: 'Original fixture',
  background: '#101010',
  foreground: '#eeeeee',
  accent: '#aaaaaa',
};
it('accepts bounded data-only palettes and refuses unreadable colors, arbitrary tokens, CSS/URL values and oversized files', () => {
  expect(readPalette(JSON.stringify(palette))).toEqual(palette);
  for (const v of [
    { ...palette, foreground: palette.background },
    { ...palette, accent: palette.background },
    { ...palette, background: 'url(https://example.test)' },
    { ...palette, css: 'body{}' },
    { ...palette, version: 2 },
  ])
    expect(() => parsePalette(v)).toThrow();
  expect(() => readPalette(' '.repeat(4097))).toThrow('4096');
});
it('persists notification overrides and sound choices, preserves legacy mute and refuses unknown settings', async () => {
  const a = await core.execute('agent.create', { name: 'Policy fixture' });
  await core.execute('agent.update', { id: a.id, notificationLevel: 'needs-me' });
  const next = core.require<any>('agents', a.id);
  expect(deliveryNotificationAllowed(next, 'none', 'error')).toBe(true);
  expect(deliveryNotificationAllowed(next, 'all', 'complete')).toBe(false);
  expect(
    deliveryNotificationAllowed({ muted: true, notificationLevel: 'all' }, 'all', 'error'),
  ).toBe(false);
  expect(deliveryNotificationAllowed({ notificationLevel: 'inherit' }, 'none', 'error')).toBe(
    false,
  );
  // Settings handlers are registered explicitly in this isolated Core fixture.
  const { registerSettings } = await import('../server/settings');
  registerSettings(core);
  await core.execute('settings.update', {
    taskSound: 'soft',
    actionTone: 'off',
    browserSound: true,
    actionSound: false,
  });
  expect(core.snapshot().settings.taskSound).toBe('soft');
  await expect(core.execute('settings.update', { taskSound: 'network-file' })).rejects.toThrow();
});
it('restores bounded window geometry on current displays, survives corrupt/missing files and persists maximize state', () => {
  const areas = [
    { x: 0, y: 0, width: 1280, height: 720 },
    { x: -1920, y: 0, width: 1920, height: 1080 },
  ];
  const file = join(dir, 'window.json');
  expect(readWindowState(file, areas).width).toBe(1280);
  writeFileSync(file, '{invalid');
  expect(readWindowState(file, areas).width).toBe(1280);
  writeFileSync(file, ' '.repeat(4097));
  expect(readWindowState(file, areas).width).toBe(1280);
  const saved = restoreWindowState(
    { x: -1800, y: 30, width: 1000, height: 700, maximized: true },
    areas,
  );
  expect(saved.x).toBe(-1800);
  expect(saved.maximized).toBe(true);
  expect(writeWindowState(file, saved)).toBe(true);
  expect(readWindowState(file, areas)).toEqual(saved);
  for (const input of [
    { x: Infinity },
    { x: 40000, y: 30000, width: 50000, height: 50000 },
    { x: 0, y: 0, width: -50, height: -20 },
  ]) {
    const v = restoreWindowState(input, [areas[0]]);
    expect(v.x).toBeGreaterThanOrEqual(0);
    expect(v.y).toBeGreaterThanOrEqual(0);
    expect(v.width).toBeLessThanOrEqual(1280);
    expect(v.height).toBeLessThanOrEqual(720);
    expect(v.width).toBeGreaterThanOrEqual(640);
  }
  const main = readFileSync('desktop/main.ts', 'utf8');
  expect(main).toContain('if (!key && !isolatedSmoke)');
  expect(main).toContain("window.on('close', saveBounds)");
});
it('applies and removes deterministic mail rules, preserves manual tags across real sync and avoids reused-ID label contamination', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_MAIL', '1');
  runtime = new Runtime(core);
  depth = new Depth(core, runtime);
  const mail = new MailService(core, new Secrets(core.store), depth);
  const fixture = await mailFixture();
  try {
    await core.execute('mail.configure', {
      host: '127.0.0.1',
      imapPort: fixture.imapPort,
      smtpPort: fixture.smtpPort,
      user: 'fixture',
      password: 'fixture-only',
      tls: false,
    });
    const rule = await core.execute('mail.rule', {
      field: 'subject',
      contains: 'FIXTURE',
      tag: 'Review',
    });
    await core.execute('mail.sync');
    const row = core.store.all<any>('mailMessages')[0];
    expect(row.tags).toEqual(['Review']);
    await core.execute('mail.tags', { id: row.id, tags: ['Keep', 'Keep'] });
    await core.execute('mail.sync');
    expect(core.require<any>('mailMessages', row.id).tags).toEqual(['Keep', 'Review']);
    await core.execute('mail.ruledelete', { id: rule.id });
    expect(core.require<any>('mailMessages', row.id).tags).toEqual(['Keep']);
    expect(
      mail.applyLabels({ ...row, raw: 'Different message reusing an IMAP identifier' }).tags,
    ).toEqual([]);
    await expect(
      core.execute('mail.rule', { field: 'script', contains: '.', tag: 'Unsafe' }),
    ).rejects.toThrow();
    await expect(
      core.execute('mail.tags', { id: row.id, tags: Array(21).fill('tag') }),
    ).rejects.toThrow();
  } finally {
    await fixture.close();
  }
});
it('isolates extension chats/tasks, serializes concurrent first sends, deduplicates retries, rejects unknown actions and revokes the bearer', async () => {
  const extension = new ExtensionService(core),
    app = express();
  extension.routes(app);
  server = await new Promise<Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const base = `http://127.0.0.1:${(server.address() as any).port}`;
  const a = await core.execute('agent.create', { name: 'Companion fixture' });
  const c = await core.execute('extension.code');
  const pair = extension.pair(c.code);
  const call = (action: string, body: unknown = {}) =>
    fetch(base + '/extension-api/' + action, {
      method: 'POST',
      headers: {
        Origin: 'chrome-extension://' + 'a'.repeat(32),
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + pair.token,
      },
      body: JSON.stringify(body),
    });
  const send = {
    agentId: a.id,
    text: '<script>inert fixture text</script>',
    clientMessageId: 'companion-stable-request',
  };
  const results = await Promise.all([call('send', send), call('send', send)]);
  expect(results.map((r) => r.status)).toEqual([200, 200]);
  const ds = await Promise.all(results.map((r) => r.json()));
  expect(ds[0].id).toBe(ds[1].id);
  expect(core.store.all('extensionThreads')).toHaveLength(1);
  expect(core.snapshot().deliveries).toHaveLength(1);
  expect((await call('send', { ...send, text: 'Conflicting retry' })).status).toBe(403);
  expect(
    (await call('unknown-action', { ...send, clientMessageId: 'should-not-send' })).status,
  ).toBe(403);
  expect(core.snapshot().deliveries).toHaveLength(1);
  const view = await (await call('state', { agentId: a.id })).json();
  expect(view.messages[0].text).toBe(send.text);
  expect(view.tasks[0].id).toBe(ds[0].id);
  const c2 = await core.execute('extension.code');
  const pair2 = extension.pair(c2.code);
  const other = await fetch(base + '/extension-api/state', {
    method: 'POST',
    headers: {
      Origin: 'chrome-extension://' + 'a'.repeat(32),
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + pair2.token,
    },
    body: JSON.stringify({ agentId: a.id }),
  });
  expect((await other.json()).messages).toEqual([]);
  expect((await call('revoke')).status).toBe(200);
  expect((await call('state', { agentId: a.id })).status).toBe(403);
});
it('generates companion appearance/catalogs from the original shared source, with no second authored palette', () => {
  expect(readFileSync('extension/theme.css', 'utf8')).toBe(readFileSync('src/tokens.css', 'utf8'));
  const html = readFileSync('extension/panel.html', 'utf8');
  expect(html).not.toContain('innerHTML');
  const script = readFileSync('extension/panel.js', 'utf8');
  expect(script).toContain('text.textContent = message.text');
  expect(script).toContain('chrome.storage.session');
  const generated = JSON.parse(
    readFileSync('extension/locales.js', 'utf8')
      .replace('globalThis.companionCatalogs = ', '')
      .replace(/;\s*$/, ''),
  );
  expect(Object.keys(generated.en)).toEqual(
    Object.keys(JSON.parse(readFileSync('src/locales/en.json', 'utf8'))).filter((k) =>
      k.startsWith('r11'),
    ),
  );
  for (const lang of ['hi', 'es', 'de'])
    expect(Object.keys(generated[lang])).toEqual(Object.keys(generated.en));
});

it('computes usage share from reported costs instead of incorrectly showing completed-task counts', async () => {
  const { usageShare } = await import('../shared/usage');
  const rows = [{ usage: { cost: 1 } }, { usage: { cost: 3 } }, { usage: {} }] as any;
  expect(usageShare([rows[0]], rows)).toBe(0.25);
  expect(usageShare([rows[1]], rows)).toBe(0.75);
  expect(usageShare([rows[2]], rows)).toBeUndefined();
  expect(
    usageShare([{ usage: { cost: 0 } }] as any, [{ usage: { cost: 0 } }] as any),
  ).toBeUndefined();
});
