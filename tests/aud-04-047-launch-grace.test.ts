import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { launchClaimStuck, TURN_START_GRACE_MS } from '../server/drain-grace';

// Spec file 04 row 47 (AUD-04-047): drain scheduler turn-start grace window of 300,000 ms. A launch claim whose run
// has produced no first progress inside the window is stuck: the drain aborts it and releases the conversation.
it('a launch claim is stuck only when unstarted for the full grace window', () => {
  expect(TURN_START_GRACE_MS).toBe(300000);
  expect(launchClaimStuck({ launchedAt: 0, started: false }, 299999)).toBe(false);
  expect(launchClaimStuck({ launchedAt: 0, started: false }, 300000)).toBe(true);
  expect(launchClaimStuck({ launchedAt: 0, started: true }, 900000)).toBe(false);
});

let dir: string, core: Core, runtime: Runtime;
beforeEach(() => {
  vi.useFakeTimers();
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-launch-grace-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
});
afterEach(() => {
  vi.useRealTimers();
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

// A non-demo provider reaches runtime.external; the demo provider uses its own stream.
async function hangingAgent() {
  const agent = await core.execute('agent.create', { name: 'Ada' });
  core.store.put('agents', { ...agent, provider: 'hang-test' });
  return agent;
}

// A provider whose run never reports progress: it only ends when the signal aborts.
function hangingProvider(report: boolean) {
  runtime.external = (_a: any, _d: any, delta: (t: string) => void, signal: AbortSignal) =>
    new Promise<void>((_, reject) => {
      if (report) delta('partial');
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
}

it('an unstarted launch claim is aborted and released when the grace window ends', async () => {
  hangingProvider(false);
  const a = await hangingAgent();
  await core.execute('message.send', { agentId: a.id, clientMessageId: 'grace-1', text: 'Hi' });
  runtime.schedule();
  expect(runtime.active.size).toBe(1);
  await vi.advanceTimersByTimeAsync(TURN_START_GRACE_MS - 1);
  expect(runtime.active.size).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(runtime.active.size).toBe(0);
});

it('a run that has reported progress keeps its claim past the grace window', async () => {
  hangingProvider(true);
  const a = await hangingAgent();
  await core.execute('message.send', { agentId: a.id, clientMessageId: 'grace-2', text: 'Hi' });
  runtime.schedule();
  await vi.advanceTimersByTimeAsync(TURN_START_GRACE_MS + 1000);
  expect(runtime.active.size).toBe(1);
});
