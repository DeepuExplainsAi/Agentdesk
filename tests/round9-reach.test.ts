import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHmac } from 'node:crypto';
import express from 'express';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Messaging } from '../server/messaging';
import { ExtensionService } from '../server/extension';
import { Runtime } from '../server/runtime';
import { Workflows } from '../server/workflows';
import { WorkflowTriggers } from '../server/workflow-triggers';

it('persists encrypted reply payloads across service restart, retries with a stable delivery key and bounds media transfers', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-outbox-')),
    core = new Core(new Store(dir)),
    secrets = new Secrets(core.store);
  const calls: { url: string; body: unknown; key: string | undefined }[] = [];
  let fail = true;
  const transport = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(url),
      body: init?.body,
      key: (init?.headers as any)?.['Idempotency-Key'],
    });
    if (String(url).endsWith('/sendMessage') && fail) return new Response('', { status: 503 });
    if (String(url).includes('/file/'))
      return new Response('original text fixture', { headers: { 'Content-Type': 'text/plain' } });
    return new Response('{"ok":true}');
  }) as typeof fetch;
  let messaging = new Messaging(core, secrets, transport);
  try {
    const a = await core.execute('agent.create', { name: 'Reply' });
    const c = await core.execute('messaging.save', {
      kind: 'telegram',
      agentId: a.id,
      allowed: ['sender'],
      destination: 'thread',
      token: 'fixture-token',
      enabled: true,
    });
    const incoming = { sender: 'sender', thread: 'thread', text: 'hello', eventId: 'one-event' };
    const deliveries = await Promise.all([
      messaging.incoming(c.id, incoming),
      messaging.incoming(c.id, incoming),
    ]);
    expect(core.snapshot().deliveries).toHaveLength(1);
    expect(deliveries.some((d: any) => d.duplicate)).toBe(true);
    const d = core.snapshot().deliveries[0];
    await messaging.complete({ ...d, status: 'complete' }, 'private fixture reply');
    const pending = core.require<any>('chatOutbox', d.id);
    expect(pending.status).toBe('pending');
    expect(pending.attempts).toBe(1);
    expect(JSON.stringify(core.store.all('chatOutbox'))).not.toContain('private fixture reply');
    messaging.close();
    fail = false;
    messaging = new Messaging(core, secrets, transport);
    await messaging.flushOutbox(pending.nextAt + 1);
    expect(core.require<any>('chatOutbox', d.id).status).toBe('delivered');
    const sends = calls.filter((c) => c.url.endsWith('/sendMessage'));
    expect(sends).toHaveLength(2);
    expect(sends[0].key).toBe(sends[1].key);
    await messaging.complete({ ...d, status: 'complete' }, 'duplicate completion');
    expect(calls.filter((c) => c.url.endsWith('/sendMessage'))).toHaveLength(2);
    const connector = core.require<any>('messaging', c.id);
    const file = await messaging.media(
      connector,
      'https://api.telegram.org/file/original.txt',
      'original.txt',
      'text/plain',
    );
    expect(Buffer.from(file.content.split(',')[1], 'base64').toString()).toBe(
      'original text fixture',
    );
    await messaging.sendFile(connector, file);
    expect(calls.at(-1)?.body).toBeInstanceOf(FormData);
    await expect(
      messaging.media(connector, 'https://evil.invalid/file', 'unsafe.txt', 'text/plain'),
    ).rejects.toThrow('Untrusted');
    await expect(messaging.sendFile(connector, { ...file, size: 1000001 })).rejects.toThrow(
      'Bounded',
    );
  } finally {
    messaging.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('autonomous extension reads require the exact granted site before and after dispatch and revoke invalidates in-flight work', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-auto-read-')),
    core = new Core(new Store(dir)),
    extension = new ExtensionService(core);
  const app = express();
  extension.routes(app);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((r) => server.once('listening', r));
  const base = 'http://127.0.0.1:' + (server.address() as any).port;
  try {
    const a = await core.execute('agent.create', { name: 'Read' }),
      code = await core.execute('extension.code'),
      pair = extension.pair(code.code);
    const call = async (action: string, body: unknown = {}) =>
      fetch(base + '/extension-api/' + action, {
        method: 'POST',
        headers: {
          Origin: 'chrome-extension://' + 'a'.repeat(32),
          Authorization: 'Bearer ' + pair.token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
    await expect(
      core.execute('extension.read', { id: pair.id, agentId: a.id, origin: 'https://example.org' }),
    ).rejects.toThrow('grant');
    await core.execute('extension.grant', {
      id: pair.id,
      origin: 'https://example.org',
      allowed: true,
    });
    const reading = core.execute('extension.read', {
      id: pair.id,
      agentId: a.id,
      origin: 'https://example.org',
    });
    const [task] = await (await call('read-tasks')).json();
    expect(task.origin).toBe('https://example.org');
    expect(
      (await call('read-result', { id: task.id, text: 'wrong page', url: 'https://evil.invalid/' }))
        .status,
    ).toBe(403);
    expect(
      (
        await call('read-result', {
          id: task.id,
          text: 'original fixture page',
          url: 'https://example.org/path',
        })
      ).ok,
    ).toBe(true);
    expect(await reading).toEqual({
      text: 'original fixture page',
      url: 'https://example.org/path',
      untrusted: true,
    });
    const revokedRead = core.execute('extension.read', {
      id: pair.id,
      agentId: a.id,
      origin: 'https://example.org',
    });
    const rejection = expect(revokedRead).rejects.toThrow('revoked');
    await core.execute('extension.grant', {
      id: pair.id,
      origin: 'https://example.org',
      allowed: false,
    });
    await rejection;
    expect(await (await call('read-tasks')).json()).toEqual([]);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('workflow webhook validates raw signature, timestamp window, body cap and duplicate delivery identity before run creation', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-signed-hook-')),
    core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    workflows = new Workflows(core, runtime),
    triggers = new WorkflowTriggers(core);
  try {
    const workflow = await core.execute('workflow.create', {
      name: 'Hook',
      graph: {
        nodes: [{ id: 'out', kind: 'output', name: 'Out', text: 'fixture', x: 0, y: 0 }],
        edges: [],
      },
    });
    const hook = await core.execute('workflow.trigger', {
      id: workflow.id,
      kind: 'webhook',
      enabled: true,
    });
    const timestamp = String(Date.now()),
      body = Buffer.from('{"payload":"fixture"}'),
      deliveryId = 'event-1';
    const signature = createHmac('sha256', hook.secret)
      .update(timestamp + '.' + deliveryId + '.')
      .update(body)
      .digest('hex');
    const run = await triggers.signedWebhook(hook.id, timestamp, deliveryId, signature, body);
    expect((await triggers.signedWebhook(hook.id, timestamp, deliveryId, signature, body)).id).toBe(
      run.id,
    );
    expect(core.store.all('runs')).toHaveLength(1);
    await expect(
      triggers.signedWebhook(hook.id, timestamp, deliveryId, signature, Buffer.from('{}')),
    ).rejects.toThrow('signature');
    await expect(
      triggers.signedWebhook(
        hook.id,
        timestamp,
        deliveryId,
        signature,
        body,
        Number(timestamp) + 300001,
      ),
    ).rejects.toThrow('expired');
    await expect(
      triggers.signedWebhook(hook.id, timestamp, deliveryId, signature, Buffer.alloc(16385)),
    ).rejects.toThrow('envelope');
    await core.execute('workflow.trigger', { id: workflow.id, kind: 'webhook', enabled: false });
    await expect(
      triggers.signedWebhook(hook.id, timestamp, deliveryId, signature, body),
    ).rejects.toThrow('disabled');
  } finally {
    triggers.close();
    workflows.close();
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
