import { it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commandSchemas } from '../shared/contracts';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { registerKnowledge } from '../server/knowledge';
import { Secrets } from '../server/secrets';
import { MEMORY_PER_AGENT_CAP } from '../server/memory-caps';

// Spec file 04, section 14: up to 64 memories per agent; each memory entry up to 500 characters.
// The 32-per-channel clause is not built: memories are keyed by agent only (no channel key exists).
const schema = (commandSchemas as any)['memory.save'];
const base = { agentId: 'a1', relevant: true, always: false };

it('accepts a memory entry at 500 characters and refuses 501', () => {
  expect(schema.safeParse({ ...base, text: 'a'.repeat(500) }).success).toBe(true);
  expect(schema.safeParse({ ...base, text: 'a'.repeat(501) }).success).toBe(false);
});

it('the memory editor limits text to 500 characters', () => {
  const src = readFileSync('src/components/Knowledge.tsx', 'utf8');
  expect(src).toMatch(/maxlength=\{500\}[\s\S]{0,120}rows=\{4\}/);
});

let dir: string;
let core: Core;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-memory-caps-'));
  core = new Core(new Store(dir));
  registerKnowledge(core, new Secrets(core.store));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('refuses the 65th memory for one agent, allows editing at the cap, and frees a slot on delete', async () => {
  expect(MEMORY_PER_AGENT_CAP).toBe(64);
  const agent = await core.execute('agent.create', { name: 'Memory Agent' });
  const saved: any[] = [];
  for (let i = 0; i < 64; i++) saved.push(await core.execute('memory.save', { agentId: agent.id, text: `fact ${i}` }));
  await expect(core.execute('memory.save', { agentId: agent.id, text: 'one too many' })).rejects.toThrow('64');
  const edited = await core.execute('memory.save', { id: saved[0].id, agentId: agent.id, text: 'fact 0 edited' });
  expect(edited.text).toBe('fact 0 edited');
  await core.execute('memory.delete', { id: saved[1].id });
  await core.execute('memory.save', { agentId: agent.id, text: 'fits again' });
  await expect(core.execute('memory.save', { agentId: agent.id, text: 'over again' })).rejects.toThrow('64');
});
