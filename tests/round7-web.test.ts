import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  existsSync,
  symlinkSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerWebFeatures } from '../server/web-features';
import { registerUserState } from '../server/user-state';
import { actors } from '../server/request-context';
import {
  defaultShortcuts,
  shortcutErrors,
  notificationAllowed,
  keyChord,
} from '../shared/user-behavior';
import { relevantMemories, memoryContext } from '../server/model-context';
import { stopProcesses } from '../server/safe-mode';
let core: Core, secrets: Secrets, dir: string, features: ReturnType<typeof registerWebFeatures>;
const member = {
  id: 'member',
  email: 'fixture@example.test',
  role: 'member' as const,
  agentIds: [] as string[],
};
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-web-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  features = registerWebFeatures(core, secrets);
  registerUserState(core);
});
afterEach(() => {
  stopProcesses();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
const until = async (fn: () => boolean) => {
  for (let i = 0; i < 200; i++) {
    if (fn()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw Error('Timed out');
};
it('lists real files by agent/recent/folder and performs only confirmed managed cleanup without following links', async () => {
  const a = await core.execute('agent.create', { name: 'Files' });
  core.message({
    id: 'file-message',
    conversationId: a.id,
    agentId: a.id,
    role: 'user',
    text: 'File',
    status: 'complete',
    createdAt: Date.now(),
    pinned: false,
    attachments: [{ name: 'real.txt', size: 3, content: 'data:text/plain;base64,YWJj' }],
  });
  expect(await core.execute('library.list', { recent: true, agentId: a.id })).toHaveLength(1);
  await core.execute('library.folder', { messageId: 'file-message', index: 0, folder: 'Research' });
  expect(await core.execute('library.list', { folder: 'Research' })).toHaveLength(1);
  expect(await core.execute('library.list', { folder: '__unfiled__' })).toHaveLength(0);
  expect(await actors.run(member, () => core.execute('library.list'))).toHaveLength(0);
  mkdirSync(join(dir, 'trash'));
  writeFileSync(join(dir, 'trash', 'stale.txt'), 'remove');
  const outside = join(tmpdir(), 'ad-external-' + Date.now());
  writeFileSync(outside, 'keep');
  symlinkSync(outside, join(dir, 'trash', 'link'));
  const plan = await core.execute('storage.inspect');
  expect(plan.candidates.map((f: any) => f.path)).toEqual(['trash/stale.txt']);
  await expect(core.execute('storage.cleanup', { confirmation: 'incorrect' })).rejects.toThrow(
    'plan',
  );
  const result = await core.execute('storage.cleanup', { confirmation: plan.confirmation });
  expect(result.deleted).toBe(1);
  expect(existsSync(outside)).toBe(true);
  expect(existsSync(join(dir, 'secret-storage.key'))).toBe(true);
  rmSync(outside);
  await expect(
    core.execute('storage.cleanup', { confirmation: plan.confirmation }),
  ).rejects.toThrow('plan');
});
it('enforces table read/write grants, bounded CSV, real model context and transactional invalid-input refusal', async () => {
  const a = await core.execute('agent.create', { name: 'Reader' }),
    b = await core.execute('agent.create', { name: 'Writer' });
  const t = await core.execute('table.save', {
    name: 'Local table',
    columns: ['Name', 'Notes'],
    grants: [
      { agentId: a.id, write: false },
      { agentId: b.id, write: true },
    ],
  });
  await expect(
    core.execute('table.rows', { id: t.id, agentId: a.id, rows: [['a', 'b']] }),
  ).rejects.toThrow('permission');
  await core.execute('table.csv', {
    id: t.id,
    agentId: b.id,
    csv: 'Name,Notes\r\n"A, B","=SUM(1)"',
  });
  expect((await core.execute('table.csv', { id: t.id, agentId: a.id })).csv).toContain("'=SUM(1)");
  expect(memoryContext(core, a.id, '')).toContain('A, B');
  await expect(
    core.execute('table.csv', { id: t.id, agentId: b.id, csv: 'Wrong\na' }),
  ).rejects.toThrow('header');
  expect((await core.execute('table.list', { agentId: a.id }))[0].rows).toHaveLength(1);
  await expect(
    actors.run({ ...member, agentIds: [a.id] }, () =>
      core.execute('table.rows', { id: t.id, agentId: b.id, rows: [] }),
    ),
  ).rejects.toThrow('Agent access');
  expect(await actors.run(member, () => core.execute('table.list'))).toEqual([]);
});
it('honors per-memory relevance opt-out without disabling always-used memory', () => {
  const base = { agentId: 'a', createdAt: 0, always: false, text: 'precise fixture evidence' };
  expect(
    relevantMemories(
      [
        { ...base, id: 'off', relevant: false },
        { ...base, id: 'on', relevant: true },
        { ...base, id: 'always', relevant: false, always: true },
      ],
      'a',
      'fixture',
    ).map((m) => m.id),
  ).toEqual(['always', 'on']);
});
it('stores preferences per actor, detects conflicts/reserved keys, and implements channel/event/quiet-hour rules', async () => {
  await actors.run(member, () =>
    core.execute('user.preferences', {
      value: { tabs: [{ name: 'Unread', filter: 'Unread' }], shortcuts: { search: 'Mod+Alt+K' } },
    }),
  );
  expect(
    (await actors.run({ ...member, id: 'other' }, () => core.execute('user.preferences'))).tabs,
  ).toEqual([]);
  expect((await actors.run(member, () => core.execute('user.preferences'))).tabs).toHaveLength(1);
  expect(shortcutErrors({ ...defaultShortcuts, search: defaultShortcuts.settings })).toContain(
    'conflict',
  );
  await expect(
    core.execute('user.preferences', { value: { shortcuts: { search: 'Mod+R' } } }),
  ).rejects.toThrow('Reserved');
  expect(keyChord({ key: 'k', ctrlKey: true, metaKey: false, altKey: true, shiftKey: false })).toBe(
    'Mod+Alt+K',
  );
  const e = { agentId: 'a', conversationId: 'c', status: 'complete' };
  expect(notificationAllowed({ quietStart: 22, quietEnd: 7, rules: [] }, e, 23)).toBe(false);
  expect(
    notificationAllowed(
      {
        rules: [
          { channelId: 'c', event: 'error', enabled: false },
          { agentId: 'a', event: 'complete', enabled: false },
        ],
      },
      e,
      12,
    ),
  ).toBe(false);
  expect(
    notificationAllowed(
      { rules: [{ channelId: 'other', event: 'complete', enabled: false }] },
      e,
      12,
    ),
  ).toBe(true);
});
it('publishes bounded static content under a token, audits changes and refuses traversal/disabled sites', async () => {
  const a = await core.execute('agent.create', { name: 'Publisher' });
  await expect(
    core.execute('site.publish', {
      name: 'Unsafe',
      agentId: a.id,
      files: [{ path: '../index.html', content: 'x' }],
    }),
  ).rejects.toThrow('path');
  const site = await core.execute('site.publish', {
    name: 'Fixture site',
    agentId: a.id,
    files: [
      { path: 'index.html', content: '<h1>Actual static content</h1>' },
      { path: 'nested/readme.txt', content: 'hello' },
    ],
  });
  expect(features.site(site.token, 'index.html').content).toContain('Actual static');
  expect(features.site(site.token, 'nested/readme.txt').content).toBe('hello');
  await core.execute('site.toggle', { id: site.id, enabled: false });
  expect(() => features.site(site.token, 'index.html')).toThrow('unavailable');
  await expect(actors.run(member, () => core.execute('site.list'))).rejects.toThrow('Owner');
  expect((await core.execute('site.list')).audit).toHaveLength(2);
});
it('uses actual granted HTTP and argv connections, encrypts credentials and blocks unsafe/private execution', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  let received = '';
  const http = createServer((req, res) => {
    received = req.headers.authorization || '';
    let body = '';
    req.on('data', (b) => (body += b));
    req.on('end', () => res.end(JSON.stringify({ body: JSON.parse(body) })));
  });
  await new Promise<void>((r) => http.listen(0, '127.0.0.1', r));
  try {
    const a = await core.execute('agent.create', { name: 'Connection' });
    const c = await core.execute('connection.save', {
      name: 'Fixture endpoint',
      kind: 'http',
      endpoint: `http://127.0.0.1:${(http.address() as any).port}`,
      credential: 'fixture-secret',
      agentIds: [a.id],
    });
    expect(JSON.stringify(core.store.all('connections'))).not.toContain('fixture-secret');
    expect(
      (await core.execute('connection.invoke', { id: c.id, agentId: a.id, input: 'hello' })).text,
    ).toContain('hello');
    expect(received).toBe('Bearer fixture-secret');
    core.store.put('settings', { id: 'preferences', experimentalConnections: false });
    received = 'not-called';
    await expect(
      core.execute('connection.invoke', { id: c.id, agentId: a.id, input: 'blocked' }),
    ).rejects.toThrow('off in Experimental');
    expect(received).toBe('not-called');
    core.store.put('settings', { id: 'preferences', experimentalConnections: true });
    const b = await core.execute('agent.create', { name: 'No grant' });
    await expect(
      core.execute('connection.invoke', { id: c.id, agentId: b.id, input: 'no' }),
    ).rejects.toThrow('grant');
    const cmd = await core.execute('connection.save', {
      name: 'Argv fixture',
      kind: 'command',
      command: process.execPath,
      args: ['-e', 'process.stdout.write(process.env.CUSTOM_CONNECTION_INPUT||"")'],
      agentIds: [a.id],
    });
    expect(
      (
        await core.execute('connection.invoke', {
          id: cmd.id,
          agentId: a.id,
          input: 'literal; not a shell',
        })
      ).text,
    ).toBe('literal; not a shell');
    vi.stubEnv('AGENTDESK_SAFE_MODE', '1');
    await expect(
      core.execute('connection.invoke', { id: c.id, agentId: a.id, input: 'no' }),
    ).rejects.toThrow('Safe mode');
  } finally {
    http.closeAllConnections();
    await new Promise<void>((r) => http.close(() => r()));
  }
});
it('keeps owner terminal OFF by default, enforces exact allow-list, caps output, kills and respects safe mode', async () => {
  await expect(
    core.execute('terminal.run', { command: process.execPath, args: ['--version'] }),
  ).rejects.toThrow('OFF');
  vi.stubEnv('AGENTDESK_TERMINAL', '1');
  vi.stubEnv(
    'AGENTDESK_TERMINAL_ALLOWLIST',
    JSON.stringify([{ command: process.execPath, args: ['--version'] }]),
  );
  await expect(
    core.execute('terminal.run', { command: process.execPath, args: ['-e', '0'] }),
  ).rejects.toThrow('allow-listed');
  const run = await core.execute('terminal.run', {
    command: process.execPath,
    args: ['--version'],
  });
  await until(() => core.require<any>('terminalJobs', run.id).status === 'complete');
  vi.stubEnv('AGENTDESK_TERMINAL_MODE', 'free');
  const flood = await core.execute('terminal.run', {
    command: process.execPath,
    args: ['-e', 'console.log("x".repeat(100000))'],
  });
  await until(() => core.require<any>('terminalJobs', flood.id).status !== 'running');
  expect(core.require<any>('terminalJobs', flood.id).status).toBe('output-limit');
  const wait = await core.execute('terminal.run', {
    command: process.execPath,
    args: ['-e', 'setInterval(()=>{},1000)'],
  });
  await core.execute('terminal.kill', { id: wait.id });
  expect(core.require<any>('terminalJobs', wait.id).status).toBe('stopped');
  await expect(actors.run(member, () => core.execute('terminal.status'))).rejects.toThrow('Owner');
  vi.stubEnv('AGENTDESK_SAFE_MODE', '1');
  await expect(
    core.execute('terminal.run', { command: process.execPath, args: [] }),
  ).rejects.toThrow('Safe mode');
});
