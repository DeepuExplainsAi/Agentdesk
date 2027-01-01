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

// Batch 25 D4: reasoning text is capped across all rounds of one turn. Two rounds of 40,000 reasoning
// characters each would store 80,000 without a cap; the stored reasoning must stay within the turn cap.
const CAP = 65536;
it('the stored reasoning of one turn is capped across all of its rounds', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-d4-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  let calls = 0;
  const server = createServer(async (req, res) => {
    for await (const _ of req) void _;
    calls++;
    res.setHeader('Content-Type', 'text/event-stream');
    if (calls === 1) {
      res.write(`data: {"choices":[{"delta":{"reasoning_content":"${'a'.repeat(40000)}"}}]}\n\n`);
      res.write(
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call1","type":"function","function":{"name":"echo","arguments":"{}"}}]},"finish_reason":"tool_calls"}]}\n\n',
      );
      res.end('data: [DONE]\n\n');
      return;
    }
    res.write(`data: {"choices":[{"delta":{"reasoning_content":"${'b'.repeat(40000)}"}}]}\n\n`);
    res.end(
      'data: {"choices":[{"delta":{"content":"Done."},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Reasoning fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['fixture'],
    });
    const agent = await core.execute('agent.create', {
      name: 'Agent',
      provider: provider.id,
      model: 'fixture',
    });
    core.store.put('providerContexts', { id: provider.id, mode: 'size', tokens: 4096 });
    const d = await core.execute('message.send', {
      agentId: agent.id,
      text: 'Think, then answer.',
      clientMessageId: 'd4',
    });
    for (let i = 0; i < 600 && !['complete', 'error'].includes(core.getDelivery(d.id).status); i++)
      await new Promise((r) => setTimeout(r, 25));
    const reply = core
      .snapshot()
      .messages.find((m) => m.deliveryId === d.id && m.role === 'assistant')!;
    expect(calls).toBe(2);
    expect((reply.reasoning ?? '').length).toBeLessThanOrEqual(CAP);
    expect((reply.reasoning ?? '').length).toBeGreaterThan(0);
  } finally {
    runtime.close();
    await new Promise((r) => setTimeout(r, 30));
    server.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
