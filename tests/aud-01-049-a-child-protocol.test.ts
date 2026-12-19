import { it, expect } from 'vitest';
import { ChildProtocol, CHILD_OPS } from '../server/child-protocol';

// Spec file 00 row 151 (AUD-01-049): the coordinator waits for a ready handshake on boot, then multiplexes request IDs for
// spawn, stdin, stdin-end, release-output and kill. Responses are matched by id, in any order. Streamed chunks for stdout
// and stderr are delivered by stream name. Unknown operations and unknown ids are refused, not guessed.
it('lists the five operations', () => {
  expect([...CHILD_OPS]).toEqual(['spawn', 'stdin', 'stdin-end', 'release-output', 'kill']);
});

it('refuses requests until the ready handshake arrives', () => {
  const p = new ChildProtocol();
  expect(() => p.request('spawn', {})).toThrow();
  p.receive({ type: 'ready' });
  expect(() => p.request('spawn', {})).not.toThrow();
});

it('matches responses to requests by id, even out of order', () => {
  const p = new ChildProtocol();
  p.receive({ type: 'ready' });
  const a = p.request('spawn', { cmd: 'a' });
  const b = p.request('kill', { pid: 1 });
  const got: Record<string, unknown> = {};
  p.onResponse = (id, payload) => (got[id] = payload);
  expect(p.receive({ type: 'response', id: b.id, payload: 'killed' })).toBe('matched');
  expect(p.receive({ type: 'response', id: a.id, payload: 'spawned' })).toBe('matched');
  expect(got).toEqual({ [a.id]: 'spawned', [b.id]: 'killed' });
});

it('ignores a response whose id is not pending', () => {
  const p = new ChildProtocol();
  p.receive({ type: 'ready' });
  expect(p.receive({ type: 'response', id: 'nope', payload: null })).toBe('unknown');
});

it('delivers streamed chunks by stream name without matching them to requests', () => {
  const p = new ChildProtocol();
  p.receive({ type: 'ready' });
  const chunks: string[] = [];
  p.onChunk = (stream, data) => chunks.push(`${stream}:${data}`);
  expect(p.receive({ type: 'chunk', stream: 'stdout', data: 'hello' })).toBe('chunk');
  expect(p.receive({ type: 'chunk', stream: 'stderr', data: 'oops' })).toBe('chunk');
  expect(chunks).toEqual(['stdout:hello', 'stderr:oops']);
});

it('refuses an operation outside the five', () => {
  const p = new ChildProtocol();
  p.receive({ type: 'ready' });
  expect(() => p.request('shell', {})).toThrow();
});
