import { it, expect } from 'vitest';
import {
  WalCheckpointState,
  CHECKPOINT_SHUTDOWN_WAIT_MS,
  CHECKPOINT_IDLE,
  CHECKPOINT_RUNNING,
  CHECKPOINT_CLOSED,
} from '../server/wal-checkpoint-state';

// Spec file 01, section 8.9 row 2 (AUD-01-055): a shared Int32 state (0 Idle, 1 Running, 2 Closed). Shutdown sets
// Closed and waits up to 5,000 ms, woken by atomic notify, for a running pass to finish.
it('uses the spec state values and the 5,000 ms shutdown wait', () => {
  expect([CHECKPOINT_IDLE, CHECKPOINT_RUNNING, CHECKPOINT_CLOSED]).toEqual([0, 1, 2]);
  expect(CHECKPOINT_SHUTDOWN_WAIT_MS).toBe(5000);
});

it('keeps its state in a shared Int32 buffer', () => {
  const s = new WalCheckpointState();
  expect(s.buffer).toBeInstanceOf(SharedArrayBuffer);
  expect(s.state()).toBe(CHECKPOINT_IDLE);
});

it('admits one run at a time: begin only from Idle', () => {
  const s = new WalCheckpointState();
  expect(s.begin()).toBe(true);
  expect(s.state()).toBe(CHECKPOINT_RUNNING);
  expect(s.begin()).toBe(false);
  s.end();
  expect(s.state()).toBe(CHECKPOINT_IDLE);
  expect(s.begin()).toBe(true);
});

it('refuses new runs once closed', () => {
  const s = new WalCheckpointState();
  s.close();
  expect(s.state()).toBe(CHECKPOINT_CLOSED);
  expect(s.begin()).toBe(false);
});

it('shutdown with no run in progress resolves at once', async () => {
  const s = new WalCheckpointState();
  expect(await s.shutdown(5000)).toBe('drained');
  expect(s.state()).toBe(CHECKPOINT_CLOSED);
});

it('shutdown waits for a running pass and is woken by its end, well before the limit', async () => {
  const s = new WalCheckpointState();
  s.begin();
  const started = Date.now();
  setTimeout(() => s.end(), 20);
  expect(await s.shutdown(5000)).toBe('drained');
  expect(Date.now() - started).toBeLessThan(2000);
});

it('shutdown gives up after the limit when a pass never ends', async () => {
  const s = new WalCheckpointState();
  s.begin();
  expect(await s.shutdown(50)).toBe('timeout');
  expect(s.state()).toBe(CHECKPOINT_CLOSED);
});
