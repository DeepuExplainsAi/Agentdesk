import { it, expect } from 'vitest';
import { quitGuard } from '../server/quit-guard';

// AUD-03-100-A: the Quit Protection Guard mode. "working" (default) asks only when agents are working;
// "always" asks every time; "never" never asks.
it('the default mode asks only when agents are working', () => {
  expect(quitGuard({ activeAgents: 0 })).toEqual({ ask: false });
  expect(quitGuard({ activeAgents: 1, mode: 'working' })).toMatchObject({ ask: true });
});

it('always mode asks even with no agents working', () => {
  expect(quitGuard({ activeAgents: 0, mode: 'always' })).toMatchObject({ ask: true, choices: ['keep-running-in-background', 'quit'] });
});

it('never mode quits without asking, even with agents working', () => {
  expect(quitGuard({ activeAgents: 3, mode: 'never' })).toEqual({ ask: false });
});

it('an unknown mode is refused', () => {
  expect(() => quitGuard({ activeAgents: 0, mode: 'sometimes' as any })).toThrow();
});
