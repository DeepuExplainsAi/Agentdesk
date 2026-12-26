import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import type { Agent } from '../shared/types';
import { STALLED_RECHECK_MS } from '../server/transient-recovery';

// Spec file 01 row 82 (AUD-01-082): a stopped turn that still holds its lane is rechecked every 5 seconds.
it('while a stopped turn holds a lane, the scheduler rechecks it every 5 seconds without any other event', async () => {
  vi.useFakeTimers();
  const dir = mkdtempSync(join(tmpdir(), 'stall-recheck-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  try {
    const agent = (await core.execute('agent.create', { name: 'Stalled', provider: 'demo', model: 'demo-v1' })) as Agent;
    core.enqueue({
      agentId: agent.id,
      routedAgentId: agent.id,
      conversationId: agent.id,
      text: 'queued behind a stopped turn',
      clientMessageId: 'stall-1',
    });
    const abort = new AbortController();
    abort.abort();
    runtime.active.set(agent.id, {
      abort,
      agentId: agent.id,
      deliveryId: 'stalled-turn',
      launchedAt: Date.now(),
      started: true,
    });
    const drain = vi.spyOn(runtime, 'drain');
    runtime.schedule();
    await vi.advanceTimersByTimeAsync(1);
    const afterFirst = drain.mock.calls.length;
    await vi.advanceTimersByTimeAsync(STALLED_RECHECK_MS - 2);
    expect(drain.mock.calls.length).toBe(afterFirst);
    await vi.advanceTimersByTimeAsync(5);
    expect(drain.mock.calls.length).toBeGreaterThan(afterFirst);
    runtime.active.delete(agent.id);
  } finally {
    runtime.close();
    core.store.close();
    vi.useRealTimers();
    rmSync(dir, { recursive: true, force: true });
  }
});
