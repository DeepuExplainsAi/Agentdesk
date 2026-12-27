import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge } from '../server/knowledge';

// 0.96.7 delta (DLT-MOD-01): the per-agent skill limit is raised from 32 to 256 skills per agent.
let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-skill-limit-'));
  const store = new Store(dir);
  core = new Core(store);
  registerKnowledge(core, new Secrets(store));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('allows 256 skills on one agent and refuses the 257th', async () => {
  const agent = await core.execute('agent.create', { name: 'Skilled' });
  for (let i = 0; i < 256; i++)
    await core.execute('skill.save', {
      name: `skill-${i}`,
      description: 'd',
      content: 'c',
      agentIds: [agent.id],
      enabled: true,
    });
  await expect(
    core.execute('skill.save', {
      name: 'skill-256',
      description: 'd',
      content: 'c',
      agentIds: [agent.id],
      enabled: true,
    }),
  ).rejects.toThrow('256');
});
