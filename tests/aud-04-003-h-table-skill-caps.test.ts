import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge } from '../server/knowledge';
import { registerWebFeatures } from '../server/web-features';
import { webSchemas } from '../shared/web-contracts';

// Spec file 04, section 14 (skill cap raised to 256 per agent by the 0.96.7 delta; see delta-skill-limit.test.ts); 64 shared tables; table name up to 64 characters.
let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-table-skill-caps-'));
  const store = new Store(dir);
  core = new Core(store);
  const secrets = new Secrets(store);
  registerKnowledge(core, secrets);
  registerWebFeatures(core, secrets);
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('accepts a table name of 64 characters and refuses 65', () => {
  const save = (webSchemas as any)['table.save'];
  const base = { columns: ['a'], grants: [] };
  expect(save.safeParse({ ...base, name: 't'.repeat(64) }).success).toBe(true);
  expect(save.safeParse({ ...base, name: 't'.repeat(65) }).success).toBe(false);
});

it('refuses the 65th shared table', async () => {
  for (let i = 0; i < 64; i++) await core.execute('table.save', { name: `table ${i}`, columns: ['a'], grants: [] });
  await expect(core.execute('table.save', { name: 'one too many', columns: ['a'], grants: [] })).rejects.toThrow('64');
  const first = core.store.all<any>('tables')[0];
  await core.execute('table.save', { id: first.id, name: 'renamed', columns: ['a'], grants: [] });
});

it('refuses a 257th skill assigned to one agent (256-skill cap, 0.96.7 delta)', async () => {
  const agent = await core.execute('agent.create', { name: 'Skilled' });
  for (let i = 0; i < 256; i++)
    await core.execute('skill.save', { name: `skill-${i}`, description: 'd', content: 'c', agentIds: [agent.id], enabled: true });
  await expect(
    core.execute('skill.save', { name: 'skill-256', description: 'd', content: 'c', agentIds: [agent.id], enabled: true }),
  ).rejects.toThrow('256');
  // A skill not assigned to this agent is still allowed.
  await core.execute('skill.save', { name: 'unassigned', description: 'd', content: 'c', agentIds: [], enabled: true });
});

it('the table editor name input stops at 64 characters', () => {
  const src = readFileSync('src/components/WebFeatures.tsx', 'utf8');
  const table = src.slice(src.indexOf("tr('m529667eb9a21')"));
  expect(table.slice(0, 200)).toContain('maxLength={64}');
});
