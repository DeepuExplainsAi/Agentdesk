import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { registerKnowledge } from '../server/knowledge';
let c: Core, secrets: Secrets, dir: string, a: any;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-knowledge-'));
  c = new Core(new Store(dir));
  secrets = new Secrets(c.store);
  registerKnowledge(c, secrets);
  a = await c.execute('agent.create', { name: 'Ada' });
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});
it('saves scoped memories with explicit inclusion', async () => {
  const m = await c.execute('memory.save', {
    agentId: a.id,
    text: 'Prefer short answers',
    always: true,
  });
  expect(c.snapshot().memories[0].always).toBe(true);
  await c.execute('memory.delete', { id: m.id });
  expect(c.snapshot().memories).toHaveLength(0);
});
it('copies skills into both provider folders and refuses overwriting modifications', async () => {
  const s = await c.execute('skill.save', {
    name: 'review-code',
    description: 'Review code carefully',
    content: 'Check correctness.',
    agentIds: [a.id],
  });
  for (const folder of ['.agents', '.claude'])
    expect(
      readFileSync(join(dir, 'Agents', a.id, folder, 'skills', s.name, 'SKILL.md'), 'utf8'),
    ).toContain('Check correctness.');
  const path = join(dir, 'Agents', a.id, '.agents/skills', s.name, 'SKILL.md');
  writeFileSync(path, 'My changes');
  await expect(c.execute('skill.save', { ...s, content: 'Overwrite' })).rejects.toThrow('modified');
  expect(readFileSync(path, 'utf8')).toBe('My changes');
});
it('vault never leaks raw values or notes in snapshots', async () => {
  const v = await c.execute('vault.save', {
    name: 'Work login',
    kind: 'login',
    website: 'example.com',
    secret: 'super-secret',
    notes: 'private note',
  });
  expect(JSON.stringify(c.snapshot())).not.toContain('super-secret');
  expect(JSON.stringify(c.snapshot())).not.toContain('private note');
  expect(secrets.get(v.id)).toContain('super-secret');
  await c.execute('vault.delete', { id: v.id });
  expect(secrets.get(v.id)).toBeUndefined();
});
