import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { Routines } from '../server/routines';

// Spec file 03 row 256 (AUD-03-117-C): the routine runtime is a caller of the run status machine.
// routine.run records a queued run tied to its delivery; the run follows the delivery state
// (running, then succeeded, failed or cancelled). Transitions go through canTransition.
async function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'ad-routine-run-status-'));
  const core = new Core(new Store(dir));
  new Routines(core);
  const agent = (await core.execute('agent.create', { name: 'Run status', provider: 'demo', model: 'demo-v1' })) as any;
  const routine = (await core.execute('routine.save', {
    name: 'Status check',
    agentId: agent.id,
    prompt: 'status-prompt-marker',
    kind: 'daily',
    time: '09:00',
    cron: '',
    timezone: 'UTC',
    enabled: false,
    startAt: Date.now() + 3600000,
  })) as any;
  const cleanup = () => {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { core, agent, routine, cleanup };
}

function deliveryFor(core: Core, text: string): any {
  return core.snapshot().deliveries.find((d: any) => d.text === text);
}

it('routine.run records a queued run tied to its delivery', async () => {
  const { core, routine, cleanup } = await setup();
  try {
    await core.execute('routine.run', { id: routine.id, requestId: 'status-run-1' });
    const delivery = deliveryFor(core, 'status-prompt-marker');
    const run = core.store.get<any>('routineRuns', delivery.id);
    expect(run.status).toBe('queued');
    expect(run.routineId).toBe(routine.id);
    expect(run.deliveryId).toBe(delivery.id);
  } finally {
    cleanup();
  }
});

it('a run follows its delivery to succeeded when the delivery completes', async () => {
  const { core, routine, cleanup } = await setup();
  try {
    await core.execute('routine.run', { id: routine.id, requestId: 'status-run-2' });
    const delivery = deliveryFor(core, 'status-prompt-marker');
    core.delivery({ ...core.getDelivery(delivery.id), status: 'complete' } as any);
    core.changed();
    expect(core.store.get<any>('routineRuns', delivery.id).status).toBe('succeeded');
  } finally {
    cleanup();
  }
});

it('a run follows its delivery to failed and keeps the terminal state', async () => {
  const { core, routine, cleanup } = await setup();
  try {
    await core.execute('routine.run', { id: routine.id, requestId: 'status-run-3' });
    const delivery = deliveryFor(core, 'status-prompt-marker');
    core.delivery({ ...core.getDelivery(delivery.id), status: 'error' } as any);
    core.changed();
    expect(core.store.get<any>('routineRuns', delivery.id).status).toBe('failed');
    core.delivery({ ...core.getDelivery(delivery.id), status: 'complete' } as any);
    core.changed();
    expect(core.store.get<any>('routineRuns', delivery.id).status).toBe('failed');
  } finally {
    cleanup();
  }
});
