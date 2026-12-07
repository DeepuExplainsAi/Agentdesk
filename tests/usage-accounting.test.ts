import { it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { workspaceBackup, restoreWorkspace } from '../server/backup';
import * as accounting from '../shared/usage';
import type { Delivery, Message } from '../shared/types';

it('records explicit bounded compatible cache details and reported zero without inventing missing fields', () => {
  const result = accounting.accumulateUsage(
    {
      prompt_tokens: 100,
      completion_tokens: 20,
      cost: 0,
      prompt_tokens_details: { cached_tokens: 60, cache_creation_tokens: 10 },
    },
    undefined,
    undefined,
    true,
  );
  expect(result).toMatchObject({
    promptTokens: 100,
    completionTokens: 20,
    cost: 0,
    cachedInputTokens: 60,
    cacheCreationTokens: 10,
    cacheReadComplete: true,
    cacheCreationComplete: true,
  });
  const invalid = accounting.accumulateUsage(
    {
      prompt_tokens: 100,
      completion_tokens: -1,
      cost: Infinity,
      prompt_tokens_details: { cached_tokens: 101, cache_creation_tokens: 10 },
    },
    undefined,
    undefined,
    true,
  )!;
  expect(invalid.completionTokens).toBeUndefined();
  expect(invalid.cost).toBeUndefined();
  expect(invalid.cacheReadComplete).toBe(false);
  expect(invalid.cacheCreationComplete).toBe(false);
});

it('replaces repeated stream counters within one request and adds distinct tool-round counters once', () => {
  const wire = {
    prompt_tokens: 100,
    completion_tokens: 20,
    cost: 1,
    prompt_tokens_details: { cached_tokens: 60, cache_creation_tokens: 10 },
  };
  const first = accounting.accumulateUsage(wire, undefined, undefined, true)!;
  const repeated = accounting.accumulateUsage(wire, undefined, first, true)!;
  expect(repeated).toEqual(first);
  const second = accounting.accumulateUsage(wire, first, first, false)!;
  expect(second).toMatchObject({
    promptTokens: 200,
    completionTokens: 40,
    cost: 2,
    cachedInputTokens: 120,
    cacheCreationTokens: 20,
    cacheReadComplete: true,
  });
});

it('does not turn a partially reported multi-request turn into complete cache accounting', () => {
  const wire = {
    prompt_tokens: 100,
    completion_tokens: 20,
    prompt_tokens_details: { cached_tokens: 60, cache_creation_tokens: 10 },
  };
  const first = accounting.accumulateUsage(wire, undefined, undefined, true)!;
  const partial = accounting.accumulateUsage(
    { prompt_tokens: 20, completion_tokens: 5 },
    first,
    first,
    false,
  )!;
  expect(partial.cacheReadComplete).toBe(false);
  expect(partial.cacheCreationComplete).toBe(false);
  const last = accounting.accumulateUsage(wire, partial, partial, false)!;
  expect(last.cacheReadComplete).toBe(false);
  expect(accounting.usageSummary([{ usage: last } as Delivery]).cacheHitRate).toBeUndefined();
});

it('never labels all prompt tokens as uncached when cache metadata is absent', () => {
  const summary = accounting.usageSummary([
    { usage: { promptTokens: 100, completionTokens: 20, currency: 'USD' } } as Delivery,
  ]);
  expect(summary.processedTokens).toBe(120);
  expect(summary.outputTokens).toBe(20);
  expect(summary.uncachedInputTokens).toBeUndefined();
  expect(summary.tokensWithoutCacheReads).toBeUndefined();
  expect(summary.cachedInputTokens).toBeUndefined();
  expect(summary.cost).toBeUndefined();
  expect(accounting.usageSummary([]).processedTokens).toBeUndefined();
});

it('derives cache totals only from complete reported parts, including a valid zero hit rate', () => {
  const report = accounting.accumulateUsage(
    {
      prompt_tokens: 100,
      completion_tokens: 20,
      cost: 0,
      prompt_tokens_details: { cached_tokens: 0, cache_creation_tokens: 0 },
    },
    undefined,
    undefined,
    true,
  )!;
  expect(accounting.usageSummary([{ usage: report } as Delivery])).toMatchObject({
    processedTokens: 120,
    tokensWithoutCacheReads: 120,
    uncachedInputTokens: 100,
    cachedInputTokens: 0,
    cacheCreationTokens: 0,
    outputTokens: 20,
    cacheHitRate: 0,
    cost: 0,
  });
  expect(
    accounting.usageSummary([
      { usage: { ...report, promptTokens: 0, completionTokens: 0 } } as Delivery,
    ]).cacheHitRate,
  ).toBeUndefined();
});

it('filters actual messages by agent and inclusive UTC dates instead of showing global counts in a scoped panel', () => {
  const rows = [
    { id: 'selected', agentId: 'a', createdAt: Date.parse('2026-12-02T12:00:00Z') },
    { id: 'foreign', agentId: 'b', createdAt: Date.parse('2026-12-02T12:00:00Z') },
    { id: 'next-day', agentId: 'a', createdAt: Date.parse('2026-12-03T00:00:00Z') },
  ] as Message[];
  expect(
    accounting.filterUsageMessages(rows, 'a', '2026-12-02', '2026-12-02').map((row) => row.id),
  ).toEqual(['selected']);
});

it('persists actual streamed cache accounting across duplicate events, tool rounds, restart and validated backup', async () => {
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_PROVIDERS', '1');
  const dir = mkdtempSync(join(tmpdir(), 'ad-usage-accounting-'));
  let core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  const target = new Core(new Store(mkdtempSync(join(tmpdir(), 'ad-usage-restore-'))));
  let calls = 0;
  const fixture = createServer(async (request, response) => {
    for await (const _ of request) {
      /* consume local fixture request */
    }
    calls++;
    if (calls === 10) {
      response.writeHead(503);
      response.end('Local tool-round interruption');
      return;
    }
    const tool = calls % 2 === 1;
    const usage =
      calls === 6 || calls === 7
        ? undefined
        : tool
          ? {
              prompt_tokens: 100,
              completion_tokens: 20,
              cost: 1,
              prompt_tokens_details: { cached_tokens: 60, cache_creation_tokens: 10 },
            }
          : {
              prompt_tokens: 20,
              completion_tokens: 5,
              cost: 0.5,
              ...(calls === 2
                ? { prompt_tokens_details: { cached_tokens: 10, cache_creation_tokens: 2 } }
                : {}),
            };
    const event = {
      choices: [
        {
          delta: tool
            ? {
                tool_calls: [
                  {
                    index: 0,
                    id: 'usage-tool-' + calls,
                    type: 'function',
                    function: { name: 'teammates', arguments: '{}' },
                  },
                ],
              }
            : { content: 'Reported usage result' },
          finish_reason: tool ? 'tool_calls' : 'stop',
        },
      ],
      usage,
    };
    response.setHeader('Content-Type', 'text/event-stream');
    response.end(
      'data: ' +
        JSON.stringify(event) +
        '\n\n' +
        (tool ? 'data: ' + JSON.stringify({ choices: [], usage }) + '\n\n' : '') +
        'data: [DONE]\n\n',
    );
  });
  await new Promise<void>((resolve) => fixture.listen(0, '127.0.0.1', resolve));
  let closed = false;
  try {
    registerProviders(core, new Secrets(core.store), runtime, {});
    const provider = await core.execute('provider.save', {
      name: 'Reported accounting fixture',
      baseUrl: `http://127.0.0.1:${(fixture.address() as { port: number }).port}/v1`,
      models: ['fixture', 'backup'],
    });
    const agent = await core.execute('agent.create', {
      name: 'Accounting worker',
      provider: provider.id,
      model: 'fixture',
    });
    const run = async (clientMessageId: string) => {
      const delivery = await core.execute('message.send', {
        agentId: agent.id,
        text: 'Run a local reported-usage fixture',
        clientMessageId,
      });
      await expect.poll(() => core.getDelivery(delivery.id).status).toBe('complete');
      return core.getDelivery(delivery.id);
    };
    const complete = await run('complete-cache');
    expect(accounting.usageCsv([complete])).toContain('"70","12","true","true"');
    expect(complete.usage).toMatchObject({
      promptTokens: 120,
      completionTokens: 25,
      cost: 1.5,
      cachedInputTokens: 70,
      cacheCreationTokens: 12,
      cacheReadComplete: true,
      cacheCreationComplete: true,
    });
    expect(accounting.usageSummary([complete])).toMatchObject({
      processedTokens: 145,
      tokensWithoutCacheReads: 75,
      uncachedInputTokens: 38,
    });
    const partial = await run('partial-cache');
    expect(partial.usage).toMatchObject({
      promptTokens: 120,
      completionTokens: 25,
      cacheReadComplete: false,
      cacheCreationComplete: false,
    });
    expect(accounting.usageSummary([partial]).cachedInputTokens).toBeUndefined();
    expect(accounting.usageCsv([partial])).toContain('"","","false","false"');
    const missingLast = await run('missing-last-round');
    expect(accounting.usageSummary([missingLast]).processedTokens).toBeUndefined();
    expect(accounting.usageSummary([missingLast]).cachedInputTokens).toBeUndefined();
    const missingFirst = await run('missing-first-round');
    expect(accounting.usageSummary([missingFirst]).processedTokens).toBeUndefined();
    expect(accounting.usageSummary([missingFirst]).outputTokens).toBeUndefined();
    await core.execute('provider.backups', {
      agentId: agent.id,
      models: [{ provider: provider.id, model: 'backup' }],
    });
    const interrupted = await core.execute('message.send', {
      agentId: agent.id,
      text: 'Tool-round interruption must not replay earlier tool work',
      clientMessageId: 'interrupted-tool-round',
    });
    await expect
      .poll(() => ['complete', 'error'].includes(core.getDelivery(interrupted.id).status))
      .toBe(true);
    expect(core.getDelivery(interrupted.id).status).toBe('error');
    expect(calls).toBe(10);
    expect(core.getDelivery(interrupted.id).usage?.promptTokens).toBe(100);
    expect(
      accounting.usageSummary([core.getDelivery(interrupted.id)]).processedTokens,
    ).toBeUndefined();
    restoreWorkspace(target, workspaceBackup(core));
    expect(target.getDelivery(complete.id).usage).toEqual(complete.usage);
    runtime.close();
    await runtime.settle();
    closed = true;
    core.store.close();
    core = new Core(new Store(dir));
    expect(core.getDelivery(complete.id).usage).toEqual(complete.usage);
    expect(core.getDelivery(partial.id).usage?.cacheReadComplete).toBe(false);
  } finally {
    if (!closed) {
      runtime.close();
      await runtime.settle();
    }
    core.store.close();
    target.store.close();
    fixture.closeAllConnections();
    await new Promise<void>((resolve) => fixture.close(() => resolve()));
    vi.unstubAllEnvs();
  }
});

it('does not infer complete token totals after an unreported tool round', () => {
  const missing = { currency: 'USD' as const, promptComplete: false, completionComplete: false };
  const later = accounting.accumulateUsage(
    { prompt_tokens: 20, completion_tokens: 5 },
    missing,
    missing,
    false,
  )!;
  expect(accounting.usageSummary([{ usage: later } as Delivery]).processedTokens).toBeUndefined();
  const partial = accounting.accumulateUsage({ prompt_tokens: 100 }, undefined, undefined, true)!;
  const final = accounting.accumulateUsage(
    { prompt_tokens: 20, completion_tokens: 5 },
    partial,
    partial,
    false,
  )!;
  expect(accounting.usageSummary([{ usage: final } as Delivery]).outputTokens).toBeUndefined();
});

it('rejects contradictory per-delivery cache subsets before aggregation', () => {
  const rows = [
    {
      usage: {
        currency: 'USD',
        promptTokens: 10,
        completionTokens: 1,
        cachedInputTokens: 20,
        cacheCreationTokens: 0,
        cacheReadComplete: true,
        cacheCreationComplete: true,
      },
    },
    {
      usage: {
        currency: 'USD',
        promptTokens: 100,
        completionTokens: 1,
        cachedInputTokens: 0,
        cacheCreationTokens: 0,
        cacheReadComplete: true,
        cacheCreationComplete: true,
      },
    },
  ] as Delivery[];
  expect(accounting.usageSummary(rows).cachedInputTokens).toBeUndefined();
  expect(accounting.usageSummary(rows).cacheHitRate).toBeUndefined();
});

it('invalid final wire counters invalidate completeness without inventing replacement totals', () => {
  const known = accounting.accumulateUsage(
    {
      prompt_tokens: 100,
      completion_tokens: 20,
      prompt_tokens_details: { cached_tokens: 30, cache_creation_tokens: 0 },
    },
    undefined,
    undefined,
    true,
  )!;
  const invalid = accounting.accumulateUsage(
    { prompt_tokens: -1, completion_tokens: NaN },
    undefined,
    known,
    true,
  )!;
  expect(invalid.promptTokens).toBe(100);
  expect(accounting.usageSummary([{ usage: invalid } as Delivery]).processedTokens).toBeUndefined();
  expect(
    accounting.usageSummary([{ usage: invalid } as Delivery]).cachedInputTokens,
  ).toBeUndefined();
});
