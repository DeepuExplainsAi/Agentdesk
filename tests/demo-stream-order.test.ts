import { it, expect, vi } from 'vitest';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
vi.mock('node:child_process', async (original) => ({
  ...(await original<typeof import('node:child_process')>()),
  spawn: vi.fn(),
}));
import { spawn } from 'node:child_process';
import { demoStream } from '../server/runtime';

function childFixture() {
  return Object.assign(new EventEmitter(), {
    stdin: new PassThrough(),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
    kill: vi.fn(),
  });
}
it('drains final JSON lines arriving after process exit before completing', async () => {
  const child = childFixture();
  vi.mocked(spawn).mockReturnValueOnce(child as any);
  const chunks: string[] = [];
  let state = 'pending';
  const result = demoStream(
    { name: 'Fixture' } as any,
    'hello',
    (text) => chunks.push(text),
    new AbortController().signal,
  );
  void result.then(
    () => {
      state = 'resolved';
    },
    () => {
      state = 'rejected';
    },
  );
  // Node explicitly permits exit before stdio has closed, especially on Windows.
  child.emit('exit', 0);
  await Promise.resolve();
  expect(state).toBe('pending');
  child.stdout.write('{"type":"delta","text":"persist final output"}\n');
  child.stdout.end('{"type":"complete"}\n');
  child.emit('close', 0);
  await result;
  expect(chunks).toEqual(['persist final output']);
  expect(state).toBe('resolved');
});
it('rejects a drained child missing its terminal protocol event and handles input pipe errors', async () => {
  const child = childFixture();
  vi.mocked(spawn).mockReturnValueOnce(child as any);
  const result = demoStream(
    { name: 'Fixture' } as any,
    'hello',
    () => {},
    new AbortController().signal,
  );
  child.emit('close', 0);
  await expect(result).rejects.toThrow('before completing');
  const broken = childFixture();
  vi.mocked(spawn).mockReturnValueOnce(broken as any);
  const failed = demoStream(
    { name: 'Fixture' } as any,
    'hello',
    () => {},
    new AbortController().signal,
  );
  broken.stdin.emit('error', Error('EPIPE'));
  await expect(failed).rejects.toThrow('input closed');
});
