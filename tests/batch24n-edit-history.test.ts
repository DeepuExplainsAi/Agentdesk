import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders } from '../server/providers';
import type { Delivery, Message } from '../shared/types';

// An edited turn replaces the question and answer it edited. Neither may reach the provider again.
it('an edited turn sends no replaced question or answer to the provider', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-edit-history-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  const requests: string[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    requests.push(body);
    res.setHeader('Content-Type', 'text/event-stream');
    res.end('data: {"choices":[{"delta":{"content":"Edited answer"}}]}\n\ndata: [DONE]\n\n');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['fixture'],
    });
    const agent = await core.execute('agent.create', {
      name: 'Agent',
      provider: provider.id,
      model: 'fixture',
    });
    core.store.put('providerContexts', { id: provider.id, mode: 'size', tokens: 4096 });
    // The original turn, already answered.
    core.delivery({
      id: 'u0',
      agentId: agent.id,
      conversationId: agent.id,
      clientMessageId: 'u0',
      text: 'Replaced question',
      status: 'complete',
      queueOrder: 50,
      createdAt: 50,
      lane: 'main',
    } as Delivery);
    core.message({
      id: 'u0',
      conversationId: agent.id,
      agentId: agent.id,
      role: 'user',
      text: 'Replaced question',
      status: 'complete',
      createdAt: 50,
      pinned: false,
    } as Message);
    core.message({
      id: 'a0',
      conversationId: agent.id,
      agentId: agent.id,
      deliveryId: 'u0',
      role: 'assistant',
      text: 'Replaced answer',
      status: 'complete',
      createdAt: 60,
      pinned: false,
    } as Message);
    const edited = await core.execute('message.edit', {
      id: 'u0',
      text: 'Edited question',
      clientMessageId: 'edit-1',
    });
    for (let i = 0; i < 400; i++) {
      if (['complete', 'error', 'stopped'].includes(core.getDelivery(edited.id).status)) break;
      await new Promise((r) => setTimeout(r, 25));
    }
    expect(core.getDelivery(edited.id).status).toBe('complete');
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain('Edited question');
    expect(requests[0]).not.toContain('Replaced question');
    expect(requests[0]).not.toContain('Replaced answer');
  } finally {
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
