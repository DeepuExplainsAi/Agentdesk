import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { Runtime } from '../server/runtime';
import { registerProviders, openAIStream } from '../server/providers';
import type { Delivery, Message } from '../shared/types';

// A retried turn must take its history with one boundary for questions and answers alike:
// an answer belongs to the turn of its question, so a later turn's answer must not reach the provider.
it('a retried turn sends no answer from a later turn, with the same boundary as the questions', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-retry-history-'));
  const core = new Core(new Store(dir)),
    runtime = new Runtime(core),
    secrets = new Secrets(core.store);
  const requests: string[] = [];
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    requests.push(body);
    res.setHeader('Content-Type', 'text/event-stream');
    res.end('data: {"choices":[{"delta":{"content":"ok"}}]}\n\ndata: [DONE]\n\n');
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
    const conv = agent.id;
    const user = (id: string, text: string, createdAt: number) =>
      core.message({
        id,
        conversationId: conv,
        agentId: agent.id,
        role: 'user',
        text,
        status: 'complete',
        createdAt,
        pinned: false,
      } as Message);
    const answer = (id: string, deliveryId: string, text: string, createdAt: number) =>
      core.message({
        id,
        conversationId: conv,
        agentId: agent.id,
        deliveryId,
        role: 'assistant',
        text,
        status: 'complete',
        createdAt,
        pinned: false,
      } as Message);
    user('u0', 'Earlier question', 50);
    answer('a0', 'u0', 'Earlier answer', 150); // ran late, after the retried turn was queued
    user('u1', 'Retried question', 100);
    user('u2', 'Later question', 200);
    answer('a2', 'u2', 'Later answer', 205);
    const d = {
      id: 'u1',
      agentId: agent.id,
      conversationId: conv,
      clientMessageId: 'u1',
      text: 'Retried question',
      status: 'running',
      queueOrder: 0,
      createdAt: 100,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    await openAIStream(core, secrets, agent, d, () => {}, new AbortController().signal);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toContain('Earlier answer');
    expect(requests[0]).not.toContain('Later question');
    expect(requests[0]).not.toContain('Later answer');
  } finally {
    runtime.close();
    core.store.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
