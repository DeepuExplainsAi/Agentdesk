import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
it('delivers 50 concurrently streaming fixture conversations without loss, reordering or unbounded memory', async () => {
  vi.stubEnv('AGENTDESK_MAX_ACTIVE_DELIVERIES', '50');
  const dir = mkdtempSync(join(tmpdir(), 'ad-load-')),
    core = new Core(new Store(dir)),
    runtime = new Runtime(core);
  let active = 0,
    peak = 0;
  const start = Date.now(),
    before = process.memoryUsage().rss;
  runtime.external = async (a, d, delta, signal) => {
    active++;
    peak = Math.max(peak, active);
    try {
      for (let i = 0; i < 30; i++) {
        if (signal.aborted) throw Error('aborted');
        delta(`${i},`);
        await new Promise((r) => setTimeout(r, 2));
      }
    } finally {
      active--;
    }
  };
  try {
    core.store.put('providers', {
      id: 'fixture',
      kind: 'compatible',
      enabled: true,
      models: ['demo-v1'],
      name: 'Fixture',
    });
    for (let i = 0; i < 50; i++) {
      const a = await core.execute('agent.create', { name: 'Load ' + i, provider: 'fixture' });
      core.enqueue({ agentId: a.id, text: 'stream', clientMessageId: 'load-' + i });
    }
    const deadline = Date.now() + 30000;
    while (
      core.snapshot().deliveries.some((d) => ['queued', 'running'].includes(d.status)) &&
      Date.now() < deadline
    )
      await new Promise((r) => setTimeout(r, 20));
    const snapshot = core.snapshot(),
      expected = Array.from({ length: 30 }, (_, i) => i + ',').join('');
    expect(snapshot.deliveries).toHaveLength(50);
    expect(snapshot.deliveries.every((d) => d.status === 'complete')).toBe(true);
    const messages = snapshot.messages.filter((m) => m.role === 'assistant');
    expect(messages).toHaveLength(50);
    expect(messages.every((m) => m.text === expected)).toBe(true);
    expect(peak).toBe(50);
    const growth = process.memoryUsage().rss - before;
    expect(growth).toBeLessThan(256 * 1024 * 1024);
    console.log(
      JSON.stringify({
        fixture: '50 concurrent streams × 30 ordered chunks',
        peak,
        completed: messages.length,
        milliseconds: Date.now() - start,
        rssGrowthBytes: growth,
        budgetBytes: 256 * 1024 * 1024,
      }),
    );
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
    vi.unstubAllEnvs();
  }
}, 40000);
