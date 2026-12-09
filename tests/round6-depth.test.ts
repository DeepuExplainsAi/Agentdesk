import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerRunner, runJsonLines, installPinned, type Definition } from '../server/runner';
import { Depth } from '../server/depth';
import { registerKnowledge } from '../server/knowledge';
import { registerCustomers, parseCsv } from '../server/customers';
import { loadCatalog, registerLocalCatalog } from '../server/local-catalog';
import { RoutineDepth } from '../server/routine-depth';
import { Routines } from '../server/routines';
import { compactHistory } from '../server/compaction';
import { Auth } from '../server/auth';
import { commandSchemas } from '../shared/contracts';
import { tools } from '../scripts/mcp-protocol';
import { logRecord } from '../server/structured-log';
let core: Core, runtime: Runtime, secrets: Secrets, depth: Depth, dir: string;
const def: Definition = {
  id: 'fixture',
  name: 'fixture',
  command: process.execPath,
  args: [resolve('tests/fixtures/command-agent.mjs')],
  models: ['fixture-model'],
  enabled: true,
  versionArgs: ['--version'],
  modelsArgs: ['--models'],
};
const delay = (ms = 10) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (fn()) return;
    await delay();
  }
  throw Error('condition timed out');
}
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-depth-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime, { openRouterKey: undefined });
  registerRunner(core, secrets, runtime);
  depth = new Depth(core, runtime);
  registerKnowledge(core, secrets);
  registerCustomers(core);
  registerLocalCatalog(core);
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '0');
});
afterEach(async () => {
  depth.close();
  runtime.close();
  await Promise.all([runtime.settle(), depth.settle()]);
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
it('runs the real JSONL child through send/stream/queue/steer/stop/crash/restart/resume with persisted plan and tool events', async () => {
  const provider = await core.execute('runner.save', { ...def, env: { FIXTURE_ONLY: 'yes' } });
  const a = await core.execute('agent.create', {
    name: 'CLI',
    contextWindow: 1024, // Smallest supported window must not yield a negative history budget.
    provider: provider.id,
    model: 'fixture-model',
  });
  expect((await core.execute('runner.detect', { id: provider.id })).installed).toBe(true);
  const slow = await core.execute('message.send', {
    agentId: a.id,
    text: 'slow',
    clientMessageId: 'slow',
  });
  await until(() =>
    core.snapshot().messages.some((m) => m.deliveryId === slow.id && m.text.includes('Started:')),
  );
  await core.execute('message.steer', { agentId: a.id, text: 'next-turn-steer' });
  const next = await core.execute('message.send', {
    agentId: a.id,
    text: 'second',
    clientMessageId: 'second',
  });
  expect(core.getDelivery(next.id).status).toBe('queued');
  await core.execute('agent.interrupt', { id: a.id });
  await until(() => core.getDelivery(next.id).status === 'complete');
  expect(core.getDelivery(slow.id).status).toBe('stopped');
  expect(core.snapshot().messages.find((m) => m.deliveryId === next.id)?.text).toContain(
    'next-turn-steer',
  );
  expect(
    core.store
      .all<any>('runnerEvents')
      .some((r) => r.event.type === 'plan' && r.event.steps[0].status === 'done'),
  ).toBe(true);
  expect(core.store.all<any>('runnerEvents').some((r) => r.event.type === 'tool')).toBe(true);
  const crash = await core.execute('message.send', {
    agentId: a.id,
    text: 'crash',
    clientMessageId: 'crash',
  });
  await until(() => core.getDelivery(crash.id).status === 'error');
  expect(core.getDelivery(crash.id).error).toContain('resume or retry');
  runtime.close();
  await runtime.settle();
  runtime = new Runtime(core);
  registerProviders(core, secrets, runtime, { openRouterKey: undefined });
  registerRunner(core, secrets, runtime);
  const resumed = await core.execute('runner.resume', { agentId: a.id });
  await until(() => core.getDelivery(resumed.id).status === 'complete');
  expect(core.snapshot().messages.find((m) => m.deliveryId === resumed.id)?.text).toContain(
    'Resumed:',
  );
  expect(core.store.all('runnerSessions')).toHaveLength(1);
});
it('bounds child output, timeout, invalid events and unsafe environment; never interprets shell text', async () => {
  const events: any[] = [];
  await runJsonLines(
    { ...def, args: [...def.args, '; touch /tmp/not-a-command'] },
    { prompt: 'literal' },
    (e) => events.push(e),
    new AbortController().signal,
  );
  expect(events.some((e) => e.type === 'finish')).toBe(true);
  await expect(
    runJsonLines(def, { prompt: 'slow' }, () => {}, new AbortController().signal, {}, 40),
  ).rejects.toThrow('timed out');
  await expect(
    runJsonLines(def, { prompt: 'big' }, () => {}, new AbortController().signal, {}, 1000, 8),
  ).rejects.toThrow('limit');
  await expect(
    runJsonLines(def, { prompt: 'invalid-event' }, () => {}, new AbortController().signal),
  ).rejects.toThrow('Invalid runner event');
  await expect(
    runJsonLines(def, { prompt: 'error-event' }, () => {}, new AbortController().signal),
  ).rejects.toThrow('Runner reported an error');
  await expect(
    core.execute('runner.save', { ...def, env: { NODE_OPTIONS: '--inspect' } }),
  ).rejects.toThrow('Unsafe');
  await expect(core.execute('runner.save', { ...def, command: 'node --eval bad' })).rejects.toThrow(
    'absolute',
  );
});
it('downloads only locked bytes from a local fixture, refuses a mismatch and atomically replaces the destination', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const bytes = Buffer.from('fixture executable');
  const server = createServer((_q, r) => r.end(bytes));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const port = (server.address() as any).port;
    const lock = {
      fixture: {
        url: `http://127.0.0.1:${port}/bin`,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        file: 'agent',
        version: '1',
      },
    };
    const installed = await installPinned(dir, 'fixture', lock);
    expect(readFileSync(installed.path)).toEqual(bytes);
    await installPinned(dir, 'fixture', lock);
    await expect(
      installPinned(dir, 'fixture', { fixture: { ...lock.fixture, sha256: '0'.repeat(64) } }),
    ).rejects.toThrow('hash mismatch');
    expect(readFileSync(installed.path)).toEqual(bytes);
    await expect(installPinned(dir, 'missing', lock)).rejects.toThrow('No pinned');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
it('side questions and helpers do not insert chat history; proposals require explicit approval and portable import contains no provider secrets', async () => {
  const a = await core.execute('agent.create', { name: 'Parent' });
  const before = core.snapshot().messages.length;
  expect(
    (await core.execute('agent.question', { agentId: a.id, text: 'What next?' })).text,
  ).toBeTruthy();
  const helper = await core.execute('agent.helper', { agentId: a.id, text: 'Check one thing' });
  expect(core.require<any>('helpers', helper.id).status).toBe('complete');
  expect(core.snapshot().messages).toHaveLength(before);
  const proposed = await core.execute('agent.propose', {
    agentId: a.id,
    description: 'A careful reviewer',
  });
  expect(proposed.instructions).toBeTruthy();
  expect(core.snapshot().agents).toHaveLength(1);
  const review = await core.execute('agent.review', { agentId: a.id });
  expect(core.snapshot().memories).toHaveLength(0);
  await core.execute('review.decide', { id: review.id, approved: true });
  expect(core.snapshot().memories).toHaveLength(1);
  await expect(core.execute('review.decide', { id: review.id, approved: true })).rejects.toThrow(
    'decided',
  );
  const bundle = await core.execute('agent.portable', { id: a.id });
  expect(JSON.stringify(bundle)).not.toMatch(/provider|secret|session/i);
  const copy = await core.execute('agent.import', { bundle });
  expect(copy.provider).toBe('demo');
  expect(core.snapshot().memories.filter((m) => m.agentId === copy.id)).toHaveLength(1);
  await expect(
    core.execute('agent.import', { bundle: { ...bundle, password: 'injected' } }),
  ).rejects.toThrow();
});
it('enforces communication rules, tombstones deletion, and shared-task state transitions', async () => {
  const a = await core.execute('agent.create', { name: 'A' }),
    b = await core.execute('agent.create', { name: 'B' });
  await core.execute('agent.policy', { agentId: a.id, allowed: [] });
  await expect(
    core.execute('agent.message', {
      fromId: a.id,
      toId: b.id,
      text: 'No',
      clientMessageId: 'deny',
    }),
  ).rejects.toThrow('policy');
  await core.execute('agent.policy', { agentId: a.id, allowed: [b.id] });
  const d = await core.execute('agent.message', {
    fromId: a.id,
    toId: b.id,
    text: 'Yes',
    clientMessageId: 'yes',
  });
  await until(() => core.getDelivery(d.id).status === 'complete');
  await core.execute('message.delete', { id: d.id });
  expect(core.getMessage(d.id).deletedAt).toBeTruthy();
  expect(core.getMessage(d.id).text).toBe('[Deleted message]');
  const channel = await core.execute('channel.save', {
    name: 'team',
    agentIds: [a.id, b.id],
    leadId: a.id,
    purpose: '',
  });
  await expect(
    core.execute('channel.control', { id: channel.id, action: 'reassign', agentId: b.id }),
  ).rejects.toThrow('Stop');
  await core.execute('channel.control', { id: channel.id, action: 'stop' });
  await core.execute('channel.control', { id: channel.id, action: 'reassign', agentId: b.id });
  await core.execute('channel.control', { id: channel.id, action: 'resume' });
  expect(core.require<any>('channels', channel.id).leadId).toBe(b.id);
  await core.execute('channel.control', { id: channel.id, action: 'archive' });
  await expect(
    core.execute('channel.control', { id: channel.id, action: 'resume' }),
  ).rejects.toThrow('Restore');
  await core.execute('channel.control', { id: channel.id, action: 'restore' });
  expect(core.require<any>('channels', channel.id).archived).toBe(false);
});
it('extractively compacts above the context budget, preserving every original message', async () => {
  const a = await core.execute('agent.create', { name: 'History' });
  const messages = Array.from({ length: 10 }, (_, i) => ({
    id: 'm-' + i,
    conversationId: a.id,
    agentId: a.id,
    role: 'assistant' as const,
    text: ('Original ' + i + ' ').repeat(300),
    status: 'complete' as const,
    createdAt: i,
    pinned: false,
  }));
  messages.forEach((m) => core.message(m));
  const result = compactHistory(core, a.id, messages, 4000);
  expect(result[0].role).toBe('system');
  expect(core.store.all('compactions')).toHaveLength(1);
  expect(result.length).toBeLessThan(messages.length);
  expect(core.getMessage('m-0').text).toBe(messages[0].text);
});
it('imports/exports real customer CSV with quotes/newlines, protects spreadsheet formulas and rejects malformed input transactionally', async () => {
  const customer = await core.execute('customer.save', {
    name: '=formula',
    notes: 'Line 1\n"quoted", next',
    tags: ['one', 'two'],
  });
  expect(await core.execute('customer.list', { query: 'quoted' })).toHaveLength(1);
  const csv = (await core.execute('customer.csv')).csv;
  expect(csv).toContain("'=formula");
  expect(parseCsv(csv)[1][2]).toBe(customer.notes);
  await core.execute('customer.csv', { csv });
  expect((await core.execute('customer.list')).length).toBe(2);
  const n = core.store.all('customers').length;
  await expect(
    core.execute('customer.csv', { csv: 'name,email,notes,tags\r\nGood,bad,,tag' }),
  ).rejects.toThrow();
  expect(core.store.all('customers')).toHaveLength(n);
  await core.execute('customer.delete', { id: customer.id });
  expect(core.store.get('customers', customer.id)).toBeUndefined();
});
it('pins local catalog integrity and protects modified content on update/uninstall', async () => {
  const catalog = await core.execute('catalog.list');
  expect(catalog.length).toBeGreaterThan(1);
  const installed = await core.execute('catalog.install', { id: catalog[0].id });
  expect(installed.version).toBe(1);
  await core.execute('catalog.install', { id: catalog[0].id });
  await core.execute('agent.update', { id: installed.recordId, instructions: 'My edits' });
  await expect(core.execute('catalog.install', { id: catalog[0].id })).rejects.toThrow('modified');
  await expect(core.execute('catalog.uninstall', { id: catalog[0].id })).rejects.toThrow(
    'modified',
  );
  expect(() => loadCatalog('[]', '0'.repeat(64))).toThrow('hash mismatch');
  const skill = await core.execute('catalog.install', { id: catalog[1].id });
  expect(core.store.get('skills', skill.recordId)).toBeTruthy();
  await core.execute('catalog.uninstall', { id: catalog[1].id });
  expect(core.store.get('skills', skill.recordId)).toBeUndefined();
});
it('creates revocable token calendar/webhook access, routine quiet-change metadata and failed-run retry', async () => {
  const routines = new Routines(core);
  const service = new RoutineDepth(core);
  runtime.onComplete = (d, t) => service.complete(d, t);
  try {
    const a = await core.execute('agent.create', { name: 'Routine' });
    const r = await core.execute('routine.save', {
      name: 'Review, then\nplan',
      agentId: a.id,
      prompt: 'daily',
      kind: 'daily',
      time: '09:00',
      cron: '',
      timezone: 'UTC',
      enabled: true,
      startAt: Date.now() + 3600000,
    });
    const key = await core.execute('routine.options', { id: r.id, quiet: true, token: true });
    expect(service.calendar(r.id, key.token)).toContain('Review\\, then\\nplan');
    expect(() => service.calendar(r.id, 'bad')).toThrow('token');
    const d = await service.webhook(r.id, key.token, 'one');
    await until(() => core.getDelivery(d.id).status === 'complete');
    expect(core.require<any>('routineResults', r.id).notice).toBeTruthy();
    service.complete({ ...core.getDelivery(d.id), status: 'complete' }, 'same');
    service.complete({ ...core.getDelivery(d.id), status: 'complete' }, 'same');
    expect(core.require<any>('routineResults', r.id).notice).toBe('');
    core.delivery({ ...core.getDelivery(d.id), status: 'error' });
    service.complete({ ...core.getDelivery(d.id), status: 'error' }, 'failure');
    expect((await core.execute('routine.retry', { id: r.id })).id).not.toBe(d.id);
    await core.execute('routine.options', { id: r.id, token: true });
    expect(() => service.calendar(r.id, key.token)).toThrow('token');
  } finally {
    routines.close();
  }
});
it('all validated commands share the CLI/HTTP/MCP registry; owner process and secret commands deny other roles; safe mode blocks process paths', async () => {
  const names = Object.keys(commandSchemas);
  expect(tools.map((t) => t.name).sort()).toEqual(names.map((n) => n.replaceAll('.', '_')).sort());
  const auth = new Auth(core, 'local');
  for (const name of ['runner.save', 'provider.accounts', 'mcp.grant', 'mail.configure'])
    expect(() =>
      auth.authorize({ id: 'admin', email: 'a', role: 'admin', agentIds: [] }, name, {}),
    ).toThrow('Owner');
  vi.stubEnv('AGENTDESK_SAFE_MODE', '1');
  for (const cmd of ['runner.detect', 'mcp.tools', 'browser.open'])
    await expect(core.execute(cmd, { id: 'any', agentId: 'any' })).rejects.toThrow('Safe mode');
  await expect(runJsonLines(def, {}, () => {}, new AbortController().signal)).rejects.toThrow(
    'Safe mode',
  );
  expect(
    logRecord('request', {
      status: 200,
      method: 'POST',
      durationMs: 42,
      ...{ password: 'never', url: 'token' },
    } as any),
  ).not.toMatch(/never|token|password|url/);
});

it('persists queued work across a real store reopen and marks interrupted active turns recoverable', async () => {
  const path = join(dir, 'restart');
  let isolated = new Core(new Store(path));
  const a = await isolated.execute('agent.create', { name: 'Persisted' });
  const queued = isolated.enqueue({
    agentId: a.id,
    text: 'queued restart fixture',
    clientMessageId: 'persisted-queue',
  });
  const interrupted = isolated.enqueue({
    agentId: a.id,
    text: 'interrupted fixture',
    clientMessageId: 'interrupted',
  });
  isolated.delivery({ ...interrupted, status: 'running' });
  isolated.store.close();
  isolated = new Core(new Store(path));
  const engine = new Runtime(isolated);
  try {
    expect(isolated.getDelivery(interrupted.id).status).toBe('stopped');
    expect(isolated.getDelivery(interrupted.id).error).toContain('restart');
    // Real child startup/SQLite reopen can exceed five seconds on hosted Windows.
    // Keep the actual persisted completion assertion and an explicit bounded deadline.
    await until(() => isolated.getDelivery(queued.id).status === 'complete', 10000);
  } finally {
    engine.close();
    await engine.settle();
    isolated.store.close();
  }
});
it('detects conventional executables and discovers fixed local model ports without probing arbitrary addresses', async () => {
  const { inspectCommand } = await import('../server/runner');
  expect(await inspectCommand({ ...def, args: [] }, ['--version'])).toMatch(/^v\d/);
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const urls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    urls.push(url);
    return new Response(
      JSON.stringify(
        url.includes('11434')
          ? { models: [{ name: 'fixture-local' }] }
          : { data: [{ id: 'fixture-studio' }] },
      ),
      { status: 200 },
    );
  });
  try {
    const discovered = await core.execute('provider.discover');
    expect(discovered.found.map((p: any) => p.models[0])).toEqual([
      'fixture-local',
      'fixture-studio',
    ]);
    expect(urls).toEqual(['http://127.0.0.1:11434/api/tags', 'http://127.0.0.1:1234/v1/models']);
  } finally {
    vi.unstubAllGlobals();
  }
});
it('every literal UI command is in the validated script/API registry', () => {
  const { readdirSync } = require('node:fs') as typeof import('node:fs');
  const scan = (folder: string): string[] =>
    readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory()
        ? scan(join(folder, entry.name))
        : entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')
          ? [readFileSync(join(folder, entry.name), 'utf8')]
          : [],
    );
  const calls = scan('src')
    .join('\n')
    .matchAll(/\b(?:act|command|run)\s*(?:<[^>]*>)?\(\s*['"]([a-z]+\.[a-z]+)['"]/g);
  for (const match of calls) expect(Object.hasOwn(commandSchemas, match[1]), match[1]).toBe(true);
});

it('roundtrips new local data in secret-free v3 backups while still accepting legacy v2 bundles', async () => {
  const { registerBackup } = await import('../server/backup');
  registerBackup(core);
  const a = await core.execute('agent.create', { name: 'Portable depth' });
  await core.execute('customer.save', { name: 'Portable customer' });
  await core.execute('agent.policy', { agentId: a.id, allowed: [] });
  const { MailService } = await import('../server/mail');
  new MailService(core, secrets, depth);
  await core.execute('mail.draft', { subject: 'Portable draft', text: 'Unsent' });
  core.store.put('routineOptions', { id: 'absent', quiet: true, secretHash: 'never-export' });
  const bundle = await core.execute('workspace.backup');
  expect(bundle.version).toBe(3);
  expect(JSON.stringify(bundle)).not.toContain('never-export');
  const other = new Core(new Store(join(dir, 'restore')));
  registerBackup(other);
  try {
    await other.execute('workspace.restore', { backup: bundle });
    expect(other.store.all('customers')).toHaveLength(1);
    expect(other.store.all('mailDrafts')).toHaveLength(1);
    expect(other.store.all('communicationPolicies')).toHaveLength(1);
  } finally {
    other.store.close();
  }
  const legacy = await core.execute('workspace.backup');
  const { depthBackupSchemas } = await import('../server/backup-depth');
  for (const key of Object.keys(depthBackupSchemas)) delete legacy.data[key];
  legacy.version = 2;
  legacy.sha256 = createHash('sha256').update(JSON.stringify(legacy.data)).digest('hex');
  const old = new Core(new Store(join(dir, 'legacy')));
  registerBackup(old);
  try {
    await old.execute('workspace.restore', { backup: legacy });
    expect(old.snapshot().agents).toHaveLength(1);
  } finally {
    old.store.close();
  }
});

it('single-agent import recreates validated skill workspace files on a clean destination', async () => {
  const a = await core.execute('agent.create', { name: 'Skilled' });
  await core.execute('skill.save', {
    name: 'portable-skill',
    description: 'Portable',
    content: 'Review only supplied evidence',
    agentIds: [a.id],
  });
  const bundle = await core.execute('agent.portable', { id: a.id });
  const target = new Core(new Store(join(dir, 'portable-agent')));
  const engine = new Runtime(target),
    targetDepth = new Depth(target, engine);
  registerKnowledge(target, new Secrets(target.store));
  try {
    const imported = await target.execute('agent.import', { bundle });
    expect(target.snapshot().skills).toHaveLength(1);
    expect(
      readFileSync(
        join(
          target.store.dir,
          'Agents',
          imported.id,
          '.agents/skills',
          'portable-skill',
          'SKILL.md',
        ),
        'utf8',
      ),
    ).toContain('Review only supplied evidence');
  } finally {
    targetDepth.close();
    engine.close();
    await engine.settle();
    target.store.close();
  }
});

it.skipIf(process.platform === 'win32')(
  'bounds a detached descendant holding runner pipes after the direct child exits',
  async () => {
    const pidFile = join(dir, 'descendant.pid');
    const started = Date.now();
    try {
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      let failure = '';
      try {
        await Promise.race([
          runJsonLines(
            { ...def, args: [resolve('tests/fixtures/runner-leaked-pipe.mjs'), pidFile] },
            {},
            () => {},
            new AbortController().signal,
            {},
            500,
          ),
          new Promise<never>((_, reject) => {
            watchdog = setTimeout(
              () => reject(new Error('Runner pipe cleanup did not settle')),
              3500,
            );
          }),
        ]);
      } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
      } finally {
        if (watchdog) clearTimeout(watchdog);
      }
      // The descendant carries this turn's marker, so it is found and stopped: settlement is bounded,
      // and the turn does not hang or silently release while it runs.
      expect(failure).toBe('');
      expect(Date.now() - started).toBeLessThan(4000);
      const pid = Number(readFileSync(pidFile, 'utf8'));
      const stat = (() => {
        try {
          return readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1] || '';
        } catch {
          return 'Z'; // gone
        }
      })();
      expect(stat.startsWith('Z')).toBe(true);
    } finally {
      try {
        process.kill(Number(readFileSync(pidFile, 'utf8')), 'SIGKILL');
      } catch {}
    }
  },
  5000,
);
