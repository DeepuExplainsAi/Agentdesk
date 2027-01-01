import { it, expect } from 'vitest';
import { quitGuard } from '../server/quit-guard';

// AUD-00-039-A: the quit guard decision. With agents working, Quit asks first: "Keep Running in Background" or "Quit".
// The confirmation warns that agents and routines pause. With nothing working, Quit goes straight through.
it('with no agents working, quit goes straight through', () => {
  expect(quitGuard({ activeAgents: 0 })).toEqual({ ask: false });
});

it('with agents working, quit asks with Keep Running in Background and Quit', () => {
  const guard = quitGuard({ activeAgents: 2 });
  expect(guard).toMatchObject({ ask: true, choices: ['keep-running-in-background', 'quit'] });
});

it('the confirmation warns that agents and routines pause', () => {
  const guard = quitGuard({ activeAgents: 1 });
  expect(guard.ask ? guard.warning : '').toMatch(/agents and routines pause/i);
});
