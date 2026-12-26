import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge, agentCanUseVault } from '../server/knowledge';

// Spec file 00, row 164 (Vault Agent Access & Step-Up Secret Request Dialogs): grants and revokes a
// specific agent's access to a vault entry. No grant means no access.
let c: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-vault-grant-'));
  c = new Core(new Store(dir));
  registerKnowledge(c, new Secrets(c.store));
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('grants and revokes an agent access to one vault entry', async () => {
  const vault: any = await c.execute('vault.save', { name: 'Mail', kind: 'login', secret: 'pw' });
  const agent: any = await c.execute('agent.create', { name: 'Ada' });
  const other: any = await c.execute('agent.create', { name: 'Bo' });
  expect(agentCanUseVault(c, agent.id, vault.id)).toBe(false);
  await c.execute('vault.grant', { vaultId: vault.id, agentId: agent.id, granted: true });
  expect(agentCanUseVault(c, agent.id, vault.id)).toBe(true);
  expect(agentCanUseVault(c, other.id, vault.id)).toBe(false);
  await c.execute('vault.grant', { vaultId: vault.id, agentId: agent.id, granted: false });
  expect(agentCanUseVault(c, agent.id, vault.id)).toBe(false);
});

it('refuses a grant for an unknown vault entry or agent', async () => {
  const vault: any = await c.execute('vault.save', { name: 'Mail', kind: 'login', secret: 'pw' });
  const agent: any = await c.execute('agent.create', { name: 'Ada' });
  await expect(
    c.execute('vault.grant', { vaultId: 'vault-missing', agentId: agent.id, granted: true }),
  ).rejects.toThrow();
  await expect(
    c.execute('vault.grant', { vaultId: vault.id, agentId: 'agent-missing', granted: true }),
  ).rejects.toThrow();
});
