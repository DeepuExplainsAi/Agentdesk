import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { HOST_AGENT_CAP, hostAgentCreateAllowed } from '../server/agent-count-caps';

// Spec file 04 row (AUD-04-003), slice J: the host holds at most 500 agents. The 500th agent is refused at create time; a
// refused create writes nothing. The spec gives this as a host-level limit; creation is the enforcement point (my reading).
it('the host cap is 500 and creation is allowed only below it', () => {
  expect(HOST_AGENT_CAP).toBe(500);
  expect(hostAgentCreateAllowed(499)).toBe(true);
  expect(hostAgentCreateAllowed(500)).toBe(false);
});

it('agent.create refuses the 501st agent on the host and writes nothing for the refused create', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-host-cap-'));
  const core = new Core(new Store(dir));
  try {
    for (let i = 0; i < HOST_AGENT_CAP; i++) core.store.put('agents', { id: `seed-${i}`, name: `Seed ${i}` } as any);
    await expect(core.execute('agent.create', { name: 'Over the limit' })).rejects.toThrow('500');
    expect(core.store.all('agents')).toHaveLength(HOST_AGENT_CAP);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
