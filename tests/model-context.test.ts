import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { registerKnowledge } from '../server/knowledge';
import { modelContent, memoryContext } from '../server/model-context';
let core: Core, runtime: Runtime, dir: string, secrets: Secrets;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-context-'));
  core = new Core(new Store(dir));
  secrets = new Secrets(core.store);
  runtime = new Runtime(core);
  registerKnowledge(core, secrets);
});
afterEach(async () => {
  runtime.close();
  await new Promise((r) => setTimeout(r, 30));
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
async function settled(id: string) {
  for (let i = 0; i < 400; i++) {
    const d = core.getDelivery(id);
    if (['complete', 'error', 'stopped'].includes(d.status)) return d;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('Delivery timeout');
}
it('BM25 includes relevant reference memories, excludes unrelated and preserves always-used context', async () => {
  const a = await core.execute('agent.create', { name: 'A' });
  for (const [text, always] of [
    ['Always remember safety', true],
    ['Orchid plants require indirect sunlight', false],
    ['Database transactions use WAL', false],
  ] as const)
    await core.execute('memory.save', { agentId: a.id, text, always });
  const context = memoryContext(core, a.id, 'orchid sunlight');
  expect(context).toContain('Always remember safety');
  expect(context).toContain('Orchid');
  expect(context).not.toContain('Database');
});
it('sends UTF-8 text and validated images as compatible multimodal parts; rejects binary, mismatch and unsafe types', () => {
  const text = Buffer.from('A real text file');
  const image = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  const parts = modelContent({
    text: 'Review',
    attachments: [
      {
        name: 'note.txt',
        size: text.length,
        content: 'data:text/plain;base64,' + text.toString('base64'),
      },
      {
        name: 'pixel.png',
        size: image.length,
        content: 'data:image/png;base64,' + image.toString('base64'),
      },
    ],
  });
  expect(parts).toMatchObject([
    { type: 'text' },
    { type: 'text', text: 'Attachment: note.txt\nA real text file' },
    { type: 'image_url' },
  ]);
  expect(() =>
    modelContent({
      text: 'x',
      attachments: [{ name: 'bad.png', size: 0, content: 'data:image/png;base64,' }],
    }),
  ).toThrow('does not match');
  expect(() =>
    modelContent({
      text: 'x',
      attachments: [{ name: 'x.pdf', size: 0, content: 'data:application/pdf;base64,' }],
    }),
  ).toThrow('support');
});
it('persists actual SSE token/cost data and text file parts without changing environment-managed endpoint transport', async () => {
  let body: any;
  vi.stubGlobal('fetch', async (url: string, options: any) => {
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    body = JSON.parse(options.body);
    return new Response(
      'data: {"choices":[{"delta":{"content":"Fixture answer"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":42,"completion_tokens":7,"cost":0.00123}}\n\ndata: [DONE]\n\n',
      { headers: { 'content-type': 'text/event-stream' } },
    );
  });
  registerProviders(core, secrets, runtime, { openRouterKey: 'fixture-not-a-real-key' });
  core.store.put('settings', {
    id: 'preferences',
    sharedInstructions: 'Shared fixture provider context',
  });
  const a = await core.execute('agent.create', {
    name: 'A',
    provider: 'openrouter-env',
    model: 'openrouter/auto',
  });
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Review the file',
    clientMessageId: 'usage-fixture',
    attachments: [{ name: 'hello.txt', size: 5, content: 'data:text/plain;base64,aGVsbG8=' }],
  });
  const done = await settled(d.id);
  expect(done.status).toBe('complete');
  expect(done.usage).toEqual({
    promptTokens: 42,
    completionTokens: 7,
    promptComplete: true,
    completionComplete: true,
    cacheReadComplete: false,
    cacheCreationComplete: false,
    cost: 0.00123,
    currency: 'USD',
  });
  expect(body.messages.at(-1).content[1].text).toContain('hello');
  expect(body.messages[0].content).toContain('Shared fixture provider context');
  expect(body.stream_options.include_usage).toBe(true);
});
it('retains unknown usage as unknown rather than fabricating a demo price, and consumes steering once on the next mock call', async () => {
  vi.stubEnv('AGENTDESK_DEMO_DELAY_MS', '10');
  const a = await core.execute('agent.create', { name: 'A' });
  const first = await core.execute('message.send', {
    agentId: a.id,
    text: 'First turn',
    clientMessageId: 'steer-first',
  });
  await new Promise((r) => setTimeout(r, 40));
  await core.execute('message.steer', { agentId: a.id, text: 'Use oranges, not apples' });
  const next = await core.execute('message.send', {
    agentId: a.id,
    text: 'Second turn',
    clientMessageId: 'steer-second',
  });
  await settled(first.id);
  expect((await settled(next.id)).usage).toBeUndefined();
  const message = core.snapshot().messages.find((m) => m.deliveryId === next.id)!;
  expect(message.text).toContain('Use oranges, not apples');
  expect(core.store.all('steering')).toEqual([]);
});
it('persists a sanitized partial-output provider error and retries as a new delivery without losing context', async () => {
  registerProviders(core, secrets, runtime, { openRouterKey: 'fixture-private-key' });
  const a = await core.execute('agent.create', {
    name: 'Retry fixture',
    provider: 'openrouter-env',
    model: 'openrouter/auto',
  });
  runtime.external = async (_a, _d, delta) => {
    delta('Partial answer');
    throw new Error('private-upstream-body fixture-private-key');
  };
  const d = await core.execute('message.send', {
    agentId: a.id,
    text: 'Try a real fixture',
    clientMessageId: 'failed-turn',
  });
  expect((await settled(d.id)).status).toBe('error');
  expect(core.snapshot().messages.at(-1)?.text).toContain('Provider error: Operation failed');
  expect(JSON.stringify(core.snapshot())).not.toContain('private-upstream-body');
  expect(JSON.stringify(core.snapshot())).not.toContain('fixture-private-key');
  runtime.external = async (_a, _d, delta) => {
    delta('Successful retry fixture');
  };
  const retry = await core.execute('delivery.retry', { id: d.id, clientMessageId: 'retry-turn' });
  expect(retry.id).not.toBe(d.id);
  expect((await settled(retry.id)).status).toBe('complete');
  expect(core.snapshot().messages.at(-1)?.text).toBe('Successful retry fixture');
});
