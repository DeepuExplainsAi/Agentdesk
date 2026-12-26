import { it, expect } from 'vitest';
import { createChildLauncher } from '../server/child-launcher';
import { startUtilityChild } from '../server/utility-launcher';

// Spec file 00 row 151 (AUD-01-049): a failed utility start falls back to direct spawning for that launch.
// Three consecutive failures make direct mode sticky until restart. A success clears the failure count.
const failing = () => Promise.reject(new Error('utility child could not start'));

it('uses the utility child when it starts', async () => {
  let calls = 0;
  const launcher = createChildLauncher(() => {
    calls += 1;
    return startUtilityChild();
  });
  const session = await launcher.session();
  try {
    expect(session.mode).toBe('utility');
    if (session.mode === 'utility') {
      const started: any = await session.child.request('spawn', { command: process.execPath, args: ['-e', '0'] });
      expect(typeof started.pid).toBe('number');
    }
    expect(calls).toBe(1);
    expect(launcher.mode()).toBe('utility');
  } finally {
    if (session.mode === 'utility') await session.child.close();
  }
}, 30000);

it('falls back to direct for one launch after a failure, then tries the utility child again', async () => {
  let attempts = 0;
  const launcher = createChildLauncher(() => {
    attempts += 1;
    return attempts === 1 ? failing() : startUtilityChild();
  });
  expect((await launcher.session()).mode).toBe('direct');
  expect(launcher.mode()).toBe('utility');
  const second = await launcher.session();
  expect(second.mode).toBe('utility');
  if (second.mode === 'utility') await second.child.close();
  expect(attempts).toBe(2);
}, 30000);

it('stays in direct mode after three consecutive failures, without trying again', async () => {
  let attempts = 0;
  const launcher = createChildLauncher(() => {
    attempts += 1;
    return failing();
  });
  for (let i = 0; i < 3; i++) expect((await launcher.session()).mode).toBe('direct');
  expect(launcher.mode()).toBe('direct');
  expect((await launcher.session()).mode).toBe('direct');
  expect(attempts).toBe(3);
});
