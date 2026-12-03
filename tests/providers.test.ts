import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { Runtime } from '../server/runtime';
import { createServer, type Server } from 'node:http';
let c: Core, s: Secrets, r: Runtime, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-provider-'));
  c = new Core(new Store(dir));
  s = new Secrets(c.store);
  r = new Runtime(c);
  registerProviders(c, s, r);
});
afterEach(async () => {
  r.close();
  await new Promise((res) => setTimeout(res, 20));
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
it('encrypts and authenticates secrets without including them in snapshots', () => {
  s.set('test', 'very-secret-value');
  expect(s.get('test')).toBe('very-secret-value');
  expect(JSON.stringify(c.store.all('secrets'))).not.toContain('very-secret-value');
  expect(JSON.stringify(c.snapshot())).not.toContain('very-secret-value');
  expect(statSync(join(dir, 'secret-storage.key')).mode & 0o777).toBe(0o600);
  const row = c.store.get<any>('secrets', 'test');
  c.store.put('secrets', { ...row, id: 'other' });
  expect(() => s.get('other')).toThrow();
});
it('validates URLs and protects assigned provider models', async () => {
  await expect(
    c.execute('provider.save', {
      name: 'Bad',
      baseUrl: 'https://user:pass@example.com',
      models: ['a'],
    }),
  ).rejects.toThrow();
  const p = await c.execute('provider.save', {
    name: 'Local',
    baseUrl: 'http://127.0.0.1:1/v1',
    models: ['a'],
    apiKey: 'secret',
  });
  await c.execute('agent.create', { name: 'A', provider: p.id, model: 'a' });
  await expect(c.execute('provider.delete', { id: p.id })).rejects.toThrow('assigned');
  await expect(c.execute('provider.save', { ...p, models: ['b'] })).rejects.toThrow('assigned');
});
it('discovers models and streams a real compatible HTTP response', async () => {
  let authorized = false;
  const server = createServer((req, res) => {
    authorized = req.headers.authorization === 'Bearer test-key';
    if (req.url === '/v1/models') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ data: [{ id: 'fixture-model' }] }));
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.end('data: {"choices":[{"delta":{"content":"Hello from fixture"}}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = (server.address() as any).port;
    const p = await c.execute('provider.save', {
      name: 'Fixture',
      baseUrl: `http://127.0.0.1:${port}/v1`,
      models: ['fixture-model'],
      apiKey: 'test-key',
    });
    expect((await c.execute('provider.probe', { id: p.id })).models).toEqual(['fixture-model']);
    const a = await c.execute('agent.create', {
      name: 'A',
      provider: p.id,
      model: 'fixture-model',
    });
    const d = await c.execute('message.send', {
      agentId: a.id,
      clientMessageId: 'fixture-send',
      text: 'Hello',
    });
    await new Promise((res) => setTimeout(res, 200));
    expect(c.getDelivery(d.id).status).toBe('complete');
    expect(c.snapshot().messages.at(-1)?.text).toBe('Hello from fixture');
    expect(authorized).toBe(true);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
