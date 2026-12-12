import { it, expect } from 'vitest';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { openEventStream } from '../server/event-stream';

// Batch 25 K3: the keep-alive is an `event: ping`, which the client ignores. Only `change` refetches.
function harness(resolve: () => unknown = () => ({ ok: true })) {
  const events = new EventEmitter();
  const req = new EventEmitter();
  const writes: string[] = [];
  let ended = false;
  const res = {
    writeHead: () => undefined,
    write: (chunk: string) => {
      writes.push(chunk);
    },
    end: () => {
      ended = true;
    },
  };
  openEventStream(req as any, res as any, { events, resolve, keepAliveMs: 5 });
  return { events, req, writes, ended: () => ended };
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

it('the keep-alive is sent as event: ping, and a real change is event: change', async () => {
  const h = harness();
  await wait(22);
  const pings = h.writes.filter((w) => w.startsWith('event: ping'));
  expect(pings.length).toBeGreaterThan(0);
  expect(h.writes.filter((w) => w.startsWith('event: change'))).toHaveLength(0);
  h.events.emit('change');
  expect(h.writes.filter((w) => w.startsWith('event: change'))).toHaveLength(1);
  expect(h.writes[0]).toContain('event: ready');
});

it('the client refetches on change only: it listens for change and not for ping', () => {
  const src = readFileSync('src/api.ts', 'utf8');
  expect(src).toContain("addEventListener('change', refresh)");
  expect(src).not.toMatch(/addEventListener\('ping'/);
});

it('a session that no longer resolves ends the stream on the next event', async () => {
  let alive = true;
  const h = harness(() => alive);
  alive = false;
  await wait(12);
  expect(h.ended()).toBe(true);
});

it('closing the request stops the keep-alive and the change listener', async () => {
  const h = harness();
  h.req.emit('close');
  const before = h.writes.length;
  h.events.emit('change');
  await wait(15);
  expect(h.writes.length).toBe(before);
});
