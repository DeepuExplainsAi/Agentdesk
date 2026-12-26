import { it, expect, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import type { Agent, Provider } from '../shared/types';
import { SessionBusyError } from '../server/session-busy';
import { SESSION_BUSY_MIN_MS } from '../server/transient-recovery';

// Spec file 01 row 82 (AUD-01-082): the runtime retries a busy provider session before it produces output.
it('a turn whose provider reports a busy session is retried after 15 s and then completes', async () => {
  vi.useFakeTimers();
  const dir = mkdtempSync(join(tmpdir(), 'busy-wiring-'));
  const core = new Core(new Store(dir));
  const runtime = new Runtime(core);
  try {
    core.store.put('providers', { ...core.require<Provider>('providers', 'demo'), id: 'busy', kind: 'cli' });
    const agent = (await core.execute('agent.create', { name: 'Busy', provider: 'busy', model: 'demo-v1' })) as Agent;
    core.store.put('agents', { ...agent, provider: 'busy' });
    const d = core.enqueue({
      agentId: agent.id,
      routedAgentId: agent.id,
      conversationId: agent.id,
      text: 'hello',
      clientMessageId: 'busy-1',
    });
    let calls = 0;
    runtime.external = async () => {
      calls++;
      if (calls === 1) throw new SessionBusyError('session in use');
    };
    const run = runtime.run(d, { ...agent, provider: 'busy' } as Agent, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(SESSION_BUSY_MIN_MS - 1);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(2);
    await run;
    expect(calls).toBe(2);
  } finally {
    runtime.close();
    core.store.close();
    vi.useRealTimers();
    rmSync(dir, { recursive: true, force: true });
  }
});
