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

// Batch 25 K1: a live provider stream that breaks keeps its partial answer, and a resume sends that
// partial back as the assistant turn with a continue instruction. The provider's repeated opening
// text is not shown again, so the visible answer is the shown text plus the new text, once.
const SHOWN = 'The first part of the answer is already on screen. ';
const REST = 'And here is the rest of it.';

it('a live stream break is resumable, and a resume sends the partial once and shows no repeated text', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-live-continue-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const secrets = new Secrets(core.store);
  const bodies: any[] = [];
  let calls = 0;
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    bodies.push(JSON.parse(body));
    calls++;
    res.setHeader('Content-Type', 'text/event-stream');
    if (calls === 1) {
      res.write('data: {"choices":[{"delta":{"content":"' + SHOWN + '"}}]}\n\n');
      setTimeout(() => res.destroy(), 30);
      return;
    }
    res.write('data: {"choices":[{"delta":{"content":"' + SHOWN + REST + '"}}]}\n\n');
    res.end('data: [DONE]\n\n');
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    registerProviders(core, secrets, runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Live fixture',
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
      id: 'live-turn',
      agentId: agent.id,
      conversationId: agent.id,
      clientMessageId: 'live-turn',
      text: 'Explain the plan.',
      status: 'running',
      queueOrder: 0,
      createdAt: 9,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    const signal = new AbortController().signal;
    const shown: string[] = [];
    const delta = (t: string) => void shown.push(t);

    // First attempt: the stream breaks after the shown text.
    let firstError: any;
    await runtime.external!(core.require<any>('agents', agent.id), d, delta, signal).catch(
      (e) => (firstError = e),
    );
    expect(firstError?.streamBreak).toBe(true);
    expect(shown.join('')).toBe(SHOWN);

    // Resume: the stored partial is the assistant turn, and the provider's repeated opening is dropped.
    core.message({
      id: 'live-reply',
      conversationId: agent.id,
      agentId: agent.id,
      role: 'assistant',
      deliveryId: d.id,
      provider: provider.id,
      model: 'fixture',
      text: SHOWN,
      status: 'stopped',
      createdAt: 10,
      pinned: false,
    } as any);
    shown.length = 0;
    await runtime.external!(
      core.require<any>('agents', agent.id),
      { ...d, resumed: true, status: 'running' } as Delivery,
      delta,
      signal,
    );
    const resumeBody = bodies[1];
    const assistantTurns = resumeBody.messages
      .filter((m: any) => m.role === 'assistant')
      .map((m: any) => m.content);
    expect(assistantTurns.filter((c: string) => c === SHOWN)).toHaveLength(1);
    expect(JSON.stringify(resumeBody.messages)).toMatch(/Continue/);
    expect(shown.join('')).toBe(REST);
  } finally {
    server.close();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
});
