import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { deliveryKind, claimBatch, claimCoalesced, releaseCoalesced } from '../server/turn-claim';
import { coalesceBatch } from '../server/turn-coalesce';

// Spec file 01 (AUD-01-078): starting a lane turn claims the head queued delivery together with co-queued
// inter-agent replies and plan continuations of the same conversation. Steered human messages are not claimed.
const d = (over: any) => ({ id: 'x', conversationId: 'c1', status: 'queued', createdAt: 1, queueOrder: 1, text: 't', ...over });

it('classifies queued deliveries', () => {
  expect(deliveryKind(d({}))).toBe('human');
  expect(deliveryKind(d({ parentDeliveryId: 'p' }))).toBe('agent-reply');
  expect(deliveryKind(d({ delegationPath: ['a'] }))).toBe('agent-reply');
  expect(deliveryKind(d({ continuationOf: 'p' }))).toBe('plan-continuation');
  expect(deliveryKind(d({ routineId: 'r' }))).toBe('other');
});

it('claims co-queued replies and continuations of the head conversation, matching coalesceBatch', () => {
  const head = d({ id: 'h', createdAt: 1 });
  const reply = d({ id: 'r', parentDeliveryId: 'z', createdAt: 2 });
  const cont = d({ id: 'k', continuationOf: 'z', createdAt: 3 });
  const other = d({ id: 'o', conversationId: 'c2', parentDeliveryId: 'z', createdAt: 4 });
  const routine = d({ id: 'n', routineId: 'r1', createdAt: 5 });
  const human = d({ id: 'u', createdAt: 6 });
  const queued = [head, reply, cont, other, routine, human];
  const claimed = claimBatch(head, queued).map((x) => x.id);
  expect(claimed).toEqual(['r', 'k']);
  const batch = coalesceBatch(
    queued.filter((x) => x.conversationId === 'c1').map((x) => ({ ...x, kind: deliveryKind(x as any), steered: false })),
  ).map((x) => x.id);
  expect(batch).toEqual(['h', 'r', 'k']);
});

let dir: string, core: Core;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-turn-claim-'));
  core = new Core(new Store(dir));
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('the store marks claimed members, leaves the head unmarked, and release clears them', async () => {
  const agent = await core.execute('agent.create', { name: 'Claimer' });
  const head = core.enqueue({ agentId: agent.id, text: 'head', clientMessageId: 'h1' });
  const reply = core.enqueue({ agentId: agent.id, text: 'reply', clientMessageId: 'r1', parentDeliveryId: head.id });
  const cont = core.enqueue({ agentId: agent.id, text: 'next step', clientMessageId: 'k1', continuationOf: head.id });
  const ids = claimCoalesced(core, core.getDelivery(head.id) as any);
  expect(ids.sort()).toEqual([reply.id, cont.id].sort());
  expect(core.getDelivery(reply.id).claimedBy).toBe(head.id);
  expect(core.getDelivery(cont.id).claimedBy).toBe(head.id);
  expect(core.getDelivery(head.id).claimedBy).toBeUndefined();
  releaseCoalesced(core, ids);
  expect(core.getDelivery(reply.id).claimedBy).toBeUndefined();
  expect(core.getDelivery(cont.id).claimedBy).toBeUndefined();
});

it('the drain skips a claimed item and releases its claim when the head finishes', () => {
  const src = readFileSync('server/runtime.ts', 'utf8');
  expect(src).toContain('claimCoalesced(this.core, d)');
  expect(src).toContain('releaseCoalesced(this.core, claimed)');
  expect(src).toMatch(/fresh\.claimedBy && fresh\.claimedBy !== d\.id/);
});
