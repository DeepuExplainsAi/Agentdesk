import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge, agentCanUseVault } from '../server/knowledge';

// Spec file 00, row 164: an agent asks for a secret; the owner approves or denies. Approval creates the
// agent's grant for that entry. A decided request cannot be decided again.
let c: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-vault-req-'));
  c = new Core(new Store(dir));
  registerKnowledge(c, new Secrets(c.store));
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});

async function setup() {
  const vault: any = await c.execute('vault.save', { name: 'Mail', kind: 'login', secret: 'pw' });
  const agent: any = await c.execute('agent.create', { name: 'Ada' });
  return { vault, agent };
}

it('a request starts pending and approval grants the agent access', async () => {
  const { vault, agent } = await setup();
  const request: any = await c.execute('vault.requestStepUp', { vaultId: vault.id, agentId: agent.id });
  expect(request.status).toBe('pending');
  expect(agentCanUseVault(c, agent.id, vault.id)).toBe(false);
  const decided: any = await c.execute('vault.decideRequest', { id: request.id, approve: true });
  expect(decided.status).toBe('approved');
  expect(agentCanUseVault(c, agent.id, vault.id)).toBe(true);
  await expect(c.execute('vault.decideRequest', { id: request.id, approve: false })).rejects.toThrow(
    /already/i,
  );
});

it('a denied request grants nothing', async () => {
  const { vault, agent } = await setup();
  const request: any = await c.execute('vault.requestStepUp', { vaultId: vault.id, agentId: agent.id });
  const decided: any = await c.execute('vault.decideRequest', { id: request.id, approve: false });
  expect(decided.status).toBe('denied');
  expect(agentCanUseVault(c, agent.id, vault.id)).toBe(false);
});

it('refuses a request for an unknown vault entry', async () => {
  const { agent } = await setup();
  await expect(
    c.execute('vault.requestStepUp', { vaultId: 'vault-missing', agentId: agent.id }),
  ).rejects.toThrow();
});
