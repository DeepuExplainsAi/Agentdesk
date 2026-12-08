import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { registerSettings } from '../server/settings';
it('validates and persists effective defaults, enforces live agent/concurrency limits and preserves explicit agent choices', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agentdesk-defaults-')),
    core = new Core(new Store(dir));
  registerSettings(core);
  const runtime = new Runtime(core);
  try {
    await core.execute('settings.update', {
      defaultTimezone: 'Asia/Kolkata',
      threadsAtSameTime: 1,
      parallelThreadsPerAgent: 1,
      agentLimit: 2,
      defaultPreviewTasks: true,
      defaultBusyMode: 'steer',
    });
    const a = await core.execute('agent.create', { name: 'Inherited' });
    const b = await core.execute('agent.create', {
      name: 'Explicit',
      previewTasks: false,
      busyMode: 'queue',
    });
    expect(a).toMatchObject({ previewTasks: true, busyMode: 'steer' });
    expect(b).toMatchObject({ previewTasks: false, busyMode: 'queue' });
    await expect(core.execute('agent.create', { name: 'Over limit' })).rejects.toThrow(
      'limit reached',
    );
    await expect(core.execute('settings.update', { agentLimit: 1 })).rejects.toThrow(
      'current agent count',
    );
    await expect(core.execute('settings.update', { threadsAtSameTime: 0 })).rejects.toThrow();
    await expect(
      core.execute('settings.update', { parallelThreadsPerAgent: 1.2 }),
    ).rejects.toThrow();
    await expect(core.execute('settings.update', { defaultTimezone: 'Not/AZone' })).rejects.toThrow(
      'IANA',
    );
    expect(core.snapshot().settings.defaultTimezone).toBe('Asia/Kolkata');
    // Gate the actual runtime adapter, not a fake scheduler. No provider/network is used.
    core.store.put('providers', {
      id: 'gated',
      name: 'Gated fixture',
      enabled: true,
      models: ['test'],
      kind: 'cli',
    });
    await core.execute('agent.update', {
      id: a.id,
      provider: 'gated',
      model: 'test',
      previewTasks: false,
      busyMode: 'queue',
    });
    await core.execute('agent.update', { id: b.id, provider: 'gated', model: 'test' });
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const entered: string[] = [];
    runtime.external = async (agent) => {
      entered.push(agent.id);
      await gate;
    };
    const first = await core.execute('message.send', {
      agentId: a.id,
      text: 'First',
      clientMessageId: 'first',
    });
    const second = await core.execute('message.send', {
      agentId: b.id,
      text: 'Second',
      clientMessageId: 'second',
    });
    await new Promise<void>((r) => setImmediate(r));
    expect(entered).toEqual([a.id]);
    expect(core.getDelivery(second.id).status).toBe('queued');
    await core.execute('settings.update', { threadsAtSameTime: 2 });
    await new Promise<void>((r) => setImmediate(r));
    expect(entered).toEqual([a.id, b.id]);
    expect(core.getDelivery(second.id).status).toBe('running');
    release();
    await runtime.settle();
    expect(core.getDelivery(first.id).status).toBe('complete');
    expect(core.getDelivery(second.id).status).toBe('complete');
    expect(entered).toEqual([a.id, b.id]);
  } finally {
    runtime.close();
    await runtime.settle();
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
