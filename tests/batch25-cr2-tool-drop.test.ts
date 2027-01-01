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
import type { Delivery } from '../shared/types';

// Review finding (66247ab, server/providers.ts): a stream break after tool activity still sets resume. The
// resumed request leaves the tool calls out, so a tool such as schedule_task could run twice. After any tool
// call the drop is not resumable: the turn errors, and nothing is replayed.
it('a stream break after a tool call is not resumable, so no tool can run twice', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-cr2-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  let calls = 0;
  const server = createServer(async (req, res) => {
    for await (const _ of req) void _;
    calls++;
    res.setHeader('Content-Type', 'text/event-stream');
    if (calls === 1) {
      res.write(
        'data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"call1","type":"function","function":{"name":"echo","arguments":"{}"}}]},"finish_reason":"tool_calls"}]}\n\n',
      );
      res.end('data: [DONE]\n\n');
      return;
    }
    res.write('data: {"choices":[{"delta":{"content":"Part after the tool."}}]}\n\n');
    setTimeout(() => res.destroy(), 30);
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Tool fixture',
      baseUrl: `http://127.0.0.1:${(server.address() as any).port}/v1`,
      models: ['fixture'],
    });
    const agent = await core.execute('agent.create', {
      name: 'Agent',
      provider: provider.id,
      model: 'fixture',
    });
    core.store.put('providerContexts', { id: provider.id, mode: 'size', tokens: 4096 });
    const d = {
      id: 'tool-turn',
      agentId: agent.id,
      conversationId: agent.id,
      clientMessageId: 'tool-turn',
      text: 'Use the tool, then answer.',
      status: 'running',
      queueOrder: 0,
      createdAt: 9,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    let error: any;
    await runtime.external!(
      core.require<any>('agents', agent.id),
      d,
      () => undefined,
      new AbortController().signal,
    ).catch((e) => (error = e));
    expect(calls).toBe(2);
    expect(error).toBeDefined();
    expect(error.streamBreak).not.toBe(true);
  } finally {
    server.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
