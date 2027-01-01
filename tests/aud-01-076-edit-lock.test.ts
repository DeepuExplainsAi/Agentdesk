import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { EDIT_LOCK_MS } from '../server/mailbox';
import { orderForDrain } from '../server/turn-scheduler';

// Spec file 01 row 76 (AUD-01-076), file 01 section 2 message persistence: "locks actively edited queued items for 10 minutes".
// An edit of a queued item's text locks it; the drain does not start a locked item until the lock expires.
let c: Core, dir: string, a: any;
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'agentdesk-edit-lock-'));
  c = new Core(new Store(dir));
  a = await c.execute('agent.create', { name: 'Ada' });
});
afterEach(() => {
  c.store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('editing the text of a queued item locks it for 10 minutes', async () => {
  const d = await c.execute('message.send', { agentId: a.id, clientMessageId: 'lock-1', text: 'One' });
  const before = Date.now();
  await c.execute('queue.update', { id: d.id, text: 'Edited' });
  const until = c.getDelivery(d.id).editLockedUntil;
  expect(until).toBeGreaterThanOrEqual(before + EDIT_LOCK_MS);
  expect(until).toBeLessThanOrEqual(Date.now() + EDIT_LOCK_MS);
});

it('a hold or reorder without a text change does not lock the item', async () => {
  const d = await c.execute('message.send', { agentId: a.id, clientMessageId: 'lock-2', text: 'Two' });
  await c.execute('queue.update', { id: d.id, queueOrder: 3 });
  expect(c.getDelivery(d.id).editLockedUntil ?? 0).toBe(0);
});

it('the drain skips a locked queued item until the lock expires', async () => {
  const d = await c.execute('message.send', { agentId: a.id, clientMessageId: 'lock-3', text: 'Three' });
  await c.execute('queue.update', { id: d.id, text: 'Edited' });
  const deliveries = c.snapshot().deliveries;
  const locked = c.getDelivery(d.id).editLockedUntil as number;
  expect(orderForDrain(deliveries, locked - 1)).toEqual([]);
  expect(orderForDrain(deliveries, locked).map((x: any) => x.id)).toEqual([d.id]);
});

it('releasing an edited item (hold false) ends the edit and clears its lock', async () => {
  const d = await c.execute('message.send', { agentId: a.id, clientMessageId: 'lock-4', text: 'Four' });
  await c.execute('queue.update', { id: d.id, hold: true, text: 'Edited' });
  await c.execute('queue.update', { id: d.id, hold: false });
  expect(c.getDelivery(d.id).editLockedUntil ?? 0).toBe(0);
  expect(orderForDrain(c.snapshot().deliveries).map((x: any) => x.id)).toEqual([d.id]);
});
