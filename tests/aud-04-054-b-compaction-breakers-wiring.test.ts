import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { compactTurn } from '../server/compaction';
import { CompactionBreakers } from '../server/compaction-breakers';
import type { Delivery, Message } from '../shared/types';

// AUD-04-054-B: the breakers from AUD-04-054-A wired into the compaction handoff. Two consecutive failed compactions,
// two ineffective cycles at or above 70 percent usage, and two triggers without a new user message each halt the handoff.
const WINDOW = 10_000;

it('halts after two consecutive failed compactions and resets on success', () => {
  const b = new CompactionBreakers();
  expect(b.allowHandoff('c1', undefined, WINDOW)).toBe(true);
  b.failed('c1');
  expect(b.allowHandoff('c1', undefined, WINDOW)).toBe(true);
  b.failed('c1');
  expect(b.allowHandoff('c1', undefined, WINDOW)).toBe(false);
  b.succeeded('c1', 8000, 4000);
  expect(b.allowHandoff('c1', undefined, WINDOW)).toBe(true);
});

it('halts after two ineffective cycles that end at or above 70 percent usage', () => {
  const b = new CompactionBreakers();
  b.succeeded('c2', 8000, 7800);
  expect(b.allowHandoff('c2', undefined, WINDOW)).toBe(true);
  b.succeeded('c2', 7900, 7700);
  expect(b.allowHandoff('c2', undefined, WINDOW)).toBe(false);
});

it('an ineffective pair below 70 percent usage does not halt, and a strong cycle breaks the run', () => {
  const b = new CompactionBreakers();
  b.succeeded('c3', 5000, 4900);
  b.succeeded('c3', 4900, 4800);
  expect(b.allowHandoff('c3', undefined, WINDOW)).toBe(true);
  b.succeeded('c3', 9000, 5000);
  b.succeeded('c3', 8000, 7800);
  expect(b.allowHandoff('c3', undefined, WINDOW)).toBe(true);
});

it('two triggers without a new user message halt the third, and a new user message resets the count', () => {
  const b = new CompactionBreakers();
  expect(b.allowHandoff('c4', 'u1', WINDOW)).toBe(true);
  expect(b.allowHandoff('c4', 'u1', WINDOW)).toBe(true);
  expect(b.allowHandoff('c4', 'u1', WINDOW)).toBe(false);
  expect(b.allowHandoff('c4', 'u2', WINDOW)).toBe(true);
});

it('triggers with no user message in history are not counted by the repeated breaker', () => {
  const b = new CompactionBreakers();
  for (let i = 0; i < 5; i++) expect(b.allowHandoff('c5', undefined, WINDOW)).toBe(true);
});

it('compactTurn: two failed compactions in a row make the third turn skip the handoff stage', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-breaker-wire-'));
  const core = new Core(new Store(dir));
  try {
    const a = await core.execute('agent.create', { name: 'Breaker wiring' });
    const d = {
      id: 'turn-breaker',
      agentId: a.id,
      conversationId: a.id,
      text: 'Latest',
      clientMessageId: 'turn-breaker',
      status: 'running',
      queueOrder: 0,
      createdAt: 1,
      lane: 'main',
    } as Delivery;
    core.delivery(d);
    const history = (): Message[] =>
      [0, 1, 2].map((i) => ({
        id: 'b' + i,
        conversationId: a.id,
        agentId: a.id,
        role: 'assistant',
        text: 'y'.repeat(1600),
        status: 'complete',
        createdAt: i,
        pinned: false,
      })) as Message[];
    const phases: (string | undefined)[] = [];
    core.events.on('change', () => phases.push(core.getDelivery(d.id).contextState));
    let calls = 0;
    const failing = () => {
      calls++;
      if (calls <= 2) throw new Error('validation failed');
    };
    await expect(compactTurn(core, d, history(), 1024, true, failing)).rejects.toThrow('validation failed');
    await expect(compactTurn(core, d, history(), 1024, true, failing)).rejects.toThrow('validation failed');
    const compactingBefore = phases.filter((p) => p === 'compacting').length;
    await compactTurn(core, d, history(), 1024, true, failing);
    expect(phases.filter((p) => p === 'compacting').length).toBe(compactingBefore);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
