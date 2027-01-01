import { it, expect } from 'vitest';
import { ConnectionLru, CONNECTION_CACHE_LIMIT } from '../server/connection-lru';

// Spec file 00 row 144 (AUD-01-046): an LRU connection cache capped at 8 simultaneously open database files. The least
// recently used handle is closed when a ninth file is opened. A cached file is not opened again.
it('uses the spec cap of 8', () => {
  expect(CONNECTION_CACHE_LIMIT).toBe(8);
});

it('opens each file once and returns the same handle while it is cached', () => {
  let opens = 0;
  const lru = new ConnectionLru<{ name: string; closed: boolean }>((key) => {
    opens += 1;
    return { name: key, closed: false };
  }, (handle) => (handle.closed = true));
  const a = lru.get('a');
  expect(lru.get('a')).toBe(a);
  expect(opens).toBe(1);
});

it('closes the least recently used handle when a ninth file is opened', () => {
  const handles = new Map<string, { name: string; closed: boolean }>();
  const lru = new ConnectionLru<{ name: string; closed: boolean }>((key) => {
    const h = { name: key, closed: false };
    handles.set(key, h);
    return h;
  }, (handle) => (handle.closed = true));
  for (const k of ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8']) lru.get(k);
  expect(lru.size()).toBe(8);
  lru.get('f1'); // f1 becomes most recent; f2 is now the least recent
  lru.get('f9');
  expect(lru.size()).toBe(8);
  expect(handles.get('f2')?.closed).toBe(true);
  expect(handles.get('f1')?.closed).toBe(false);
  expect(handles.get('f9')?.closed).toBe(false);
});

it('never holds more than 8 open handles', () => {
  const lru = new ConnectionLru<number>(() => 0, () => undefined);
  for (let i = 0; i < 50; i++) lru.get('k' + i);
  expect(lru.size()).toBe(8);
});
