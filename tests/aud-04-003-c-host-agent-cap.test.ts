import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Core } from '../server/core';
import { HOST_AGENT_CAP } from '../server/agent-caps';

// Spec file 04, section 14: 500 host-level agents (hard cap, independent of the user's agent limit preference).
let core: Core, dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-host-cap-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

function seed(count: number) {
  const have = core.snapshot().agents.length;
  for (let i = have; i < count; i++) {
    core.store.put('agents', {
      id: `seed-${i}`,
      name: `Seed ${i}`,
      title: '',
      instructions: '',
      provider: 'demo',
      model: 'demo-v1',
      hue: 245,
      shape: 0,
      status: 'idle',
      pinned: false,
      hidden: false,
      unread: false,
      muted: false,
      busyMode: 'queue',
      createdAt: 1,
      updatedAt: 1,
      folder: '',
    });
  }
}

it('sets the host-level agent cap at 500', () => {
  expect(HOST_AGENT_CAP).toBe(500);
});

it('allows the 500th host agent', async () => {
  seed(HOST_AGENT_CAP - 1);
  await expect(core.execute('agent.create', { name: 'Last allowed' })).resolves.toBeTruthy();
  expect(core.snapshot().agents.length).toBe(HOST_AGENT_CAP);
});

it('refuses the 501st host agent', async () => {
  seed(HOST_AGENT_CAP);
  await expect(core.execute('agent.create', { name: 'Too many' })).rejects.toThrow(/500/);
  expect(core.snapshot().agents.length).toBe(HOST_AGENT_CAP);
});
