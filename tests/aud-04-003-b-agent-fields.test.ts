import { beforeEach, afterEach, it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commandSchemas } from '../shared/contracts';
import { Store } from '../server/db';
import { Core } from '../server/core';

// Spec file 04, section 14 (Agent Configuration Caps): agent description up to 2,000 characters;
// service tier string up to 64 characters.
const create = commandSchemas['agent.create'];
const update = commandSchemas['agent.update'];
const base = { name: 'Lead' };
let core: Core, dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-agent-fields-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('accepts a description of exactly 2,000 characters and rejects 2,001', () => {
  expect(create.safeParse({ ...base, description: 'd'.repeat(2000) }).success).toBe(true);
  expect(create.safeParse({ ...base, description: 'd'.repeat(2001) }).success).toBe(false);
});

it('accepts a service tier of exactly 64 characters and rejects 65', () => {
  expect(create.safeParse({ ...base, serviceTier: 't'.repeat(64) }).success).toBe(true);
  expect(create.safeParse({ ...base, serviceTier: 't'.repeat(65) }).success).toBe(false);
});

it('applies the same caps on agent.update', () => {
  expect(update.safeParse({ id: 'a', description: 'd'.repeat(2001) }).success).toBe(false);
  expect(update.safeParse({ id: 'a', serviceTier: 't'.repeat(65) }).success).toBe(false);
  expect(update.safeParse({ id: 'a', description: 'd'.repeat(2000) }).success).toBe(true);
});

it('defaults both fields to empty text when omitted', () => {
  const parsed = create.parse(base);
  expect(parsed.description).toBe('');
  expect(parsed.serviceTier).toBe('');
});

it('stores and returns both fields through a round trip', async () => {
  const agent: any = await core.execute('agent.create', {
    ...base,
    description: 'Handles vendor email',
    serviceTier: 'standard',
  });
  const saved = core.store.get<any>('agents', agent.id);
  expect(saved.description).toBe('Handles vendor email');
  expect(saved.serviceTier).toBe('standard');
  await core.execute('agent.update', { id: agent.id, serviceTier: 'priority' });
  expect(core.store.get<any>('agents', agent.id).serviceTier).toBe('priority');
  expect(core.store.get<any>('agents', agent.id).description).toBe('Handles vendor email');
});

it('loads an agent saved before the change with empty defaults', () => {
  core.store.put('agents', {
    id: 'agent-old',
    name: 'Old',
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
  const old = core.snapshot().agents.find((a) => a.id === 'agent-old') as any;
  expect(old.description).toBe('');
  expect(old.serviceTier).toBe('');
});
