import { it, expect } from 'vitest';
import { TeachRecorders, MAX_CONCURRENT, MAX_DURATION_MS, MAX_BYTES_PER_RECORDING, MAX_RETAINED_BYTES } from '../server/teach-recording-caps';

// AUD-04-071-A: teach recording safety caps. 2 concurrent recordings, 300000 ms maximum (stops with duration_limit),
// 104857600 bytes per recording, 209715200 bytes across retained artifacts. Closing a tab discards in-progress buffers.
it('the caps match the spec', () => {
  expect(MAX_CONCURRENT).toBe(2);
  expect(MAX_DURATION_MS).toBe(300_000);
  expect(MAX_BYTES_PER_RECORDING).toBe(104_857_600);
  expect(MAX_RETAINED_BYTES).toBe(209_715_200);
});

it('refuses a third concurrent recording', () => {
  const rec = new TeachRecorders();
  expect(rec.start('a', 't1', 0)).toEqual({ ok: true });
  expect(rec.start('b', 't2', 0)).toEqual({ ok: true });
  expect(rec.start('c', 't3', 0)).toEqual({ ok: false, code: 'concurrent_limit' });
});

it('stops a recording at 300000 ms with duration_limit', () => {
  const rec = new TeachRecorders();
  rec.start('a', 't1', 0);
  expect(rec.append('a', 10, 299_999)).toEqual({ ok: true });
  expect(rec.append('a', 10, 300_000)).toEqual({ ok: false, stopped: 'duration_limit' });
  expect(rec.status('a')).toBe('stopped');
});

it('stops a recording that passes 104857600 bytes with size_limit', () => {
  const rec = new TeachRecorders();
  rec.start('a', 't1', 0);
  expect(rec.append('a', MAX_BYTES_PER_RECORDING, 1)).toEqual({ ok: true });
  expect(rec.append('a', 1, 2)).toEqual({ ok: false, stopped: 'size_limit' });
});

it('refuses to retain an artifact that would pass 209715200 bytes across retained artifacts', () => {
  const rec = new TeachRecorders();
  for (const id of ['a', 'b', 'c']) {
    expect(rec.start(id, `t-${id}`, 0)).toEqual({ ok: true });
    rec.append(id, 100 * 1024 * 1024, 1);
    if (id !== 'c') expect(rec.retain(id)).toEqual({ ok: true });
  }
  expect(rec.retain('c')).toEqual({ ok: false, code: 'retained_limit' });
});

it('closing a tab discards its in-progress buffer but keeps retained artifacts', () => {
  const rec = new TeachRecorders();
  rec.start('a', 't1', 0);
  rec.append('a', 5, 1);
  rec.retain('a');
  rec.start('b', 't1', 0);
  rec.closeTab('t1');
  expect(rec.status('b')).toBeUndefined();
  expect(rec.status('a')).toBe('retained');
});
