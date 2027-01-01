import { it, expect, vi, afterEach, beforeEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer, type Server } from 'node:http';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { spawn } from 'node:child_process';
import { registerRunner, LIFETIME_UNSUPPORTED } from '../server/runner';

// Spy on process creation so the refusal is proven at the point of spawn, not by a marker file.
vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return { ...actual, spawn: vi.fn(actual.spawn) };
});

// The guard must refuse CLI turns on platforms without a lifetime anchor, and must not
// refuse HTTP-provider turns, which never spawn a process group.
const originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform')!;
function asPlatform(value: string) {
  Object.defineProperty(process, 'platform', { value, configurable: true });
}

let core: Core, runtime: Runtime, dir: string, server: Server | undefined;

beforeEach(() => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  dir = mkdtempSync(join(tmpdir(), 'runner-platform-guard-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  // Same order as server/index.ts: HTTP providers first, then the CLI runner wraps them.
  registerProviders(core, secrets, runtime, {});
  registerRunner(core, secrets, runtime);
});

afterEach(async () => {
  asPlatform(originalPlatform.value);
  Object.defineProperty(process, 'platform', originalPlatform);
  vi.unstubAllEnvs();
  runtime.close();
  await new Promise((res) => setTimeout(res, 20));
  core.store.close();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
  rmSync(dir, { recursive: true, force: true });
});

it('completes an HTTP-provider turn on win32', async () => {
  server = createServer((req, res) => {
    if (req.url === '/v1/models') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ data: [{ id: 'fixture-model' }] }));
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.end('data: {"choices":[{"delta":{"content":"Hello from win32"}}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as any).port;
  const provider = await core.execute('provider.save', {
    name: 'Win32 fixture',
    baseUrl: `http://127.0.0.1:${port}/v1`,
    models: ['fixture-model'],
    apiKey: 'test-key',
  });
  const agent = await core.execute('agent.create', {
    name: 'Win32 HTTP',
    provider: provider.id,
    model: 'fixture-model',
  });
  asPlatform('win32');
  const delivery = await core.execute('message.send', {
    agentId: agent.id,
    clientMessageId: 'win32-http',
    text: 'Hello',
  });
  await new Promise<void>((resolve, reject) => {
    const check = () => {
      const status = core.getDelivery(delivery.id).status;
      if (!['complete', 'error', 'stopped'].includes(status)) return;
      core.events.off('change', check);
      if (status === 'complete') resolve();
      else reject(new Error('Delivery ended as ' + status));
    };
    core.events.on('change', check);
    check();
  });
  expect(core.snapshot().messages.at(-1)?.text).toBe('Hello from win32');
});

it('refuses a CLI turn on win32 before any process is spawned', async () => {
  const runner = await core.execute('runner.save', {
    name: 'Win32 CLI fixture',
    command: process.execPath,
    args: [resolve('tests/fixtures/runner-spawn-marker.mjs'), join(dir, 'unused.marker')],
    models: ['fixture'],
    enabled: true,
  });
  const agent = await core.execute('agent.create', {
    name: 'Win32 CLI',
    provider: runner.id,
    model: 'fixture',
  });
  vi.mocked(spawn).mockClear();
  asPlatform('win32');
  await expect(
    runtime.external!(agent, {} as any, () => {}, new AbortController().signal),
  ).rejects.toThrow(LIFETIME_UNSUPPORTED);
  expect(spawn).not.toHaveBeenCalled();
});
