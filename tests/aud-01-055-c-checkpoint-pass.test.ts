import { it, expect } from 'vitest';
import { WalCheckpointState } from '../server/wal-checkpoint-state';
import { runCheckpointPass } from '../server/wal-checkpoint-pass';

// Spec file 01, section 8.9 row 2 (AUD-01-055): one passive pass at a time, refused once shutdown has closed the state,
// and the state is always returned to Idle, even when the pass fails.
it('runs one pass and returns the state to Idle', async () => {
  const s = new WalCheckpointState();
  const out = await runCheckpointPass(s, async () => ({ busy: 0, log: 4, checkpointed: 4 }));
  expect(out).toEqual({ status: 'ran', result: { busy: 0, log: 4, checkpointed: 4 } });
  expect(s.state()).toBe(0);
});

it('refuses a pass while another is running', async () => {
  const s = new WalCheckpointState();
  let release: () => void = () => undefined;
  const first = runCheckpointPass(s, () => new Promise((resolve) => (release = () => resolve({ busy: 0, log: 0, checkpointed: 0 }))));
  const second = await runCheckpointPass(s, async () => ({ busy: 0, log: 0, checkpointed: 0 }));
  expect(second).toEqual({ status: 'busy' });
  release();
  expect((await first).status).toBe('ran');
});

it('refuses a pass once shutdown has closed the state', async () => {
  const s = new WalCheckpointState();
  await s.shutdown(10);
  expect(await runCheckpointPass(s, async () => ({ busy: 0, log: 0, checkpointed: 0 }))).toEqual({ status: 'closed' });
});

it('returns the state to Idle when the pass fails', async () => {
  const s = new WalCheckpointState();
  await expect(runCheckpointPass(s, async () => { throw new Error('disk gone'); })).rejects.toThrow('disk gone');
  expect(s.state()).toBe(0);
  expect((await runCheckpointPass(s, async () => ({ busy: 0, log: 0, checkpointed: 0 }))).status).toBe('ran');
});
