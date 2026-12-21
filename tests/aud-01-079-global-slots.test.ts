import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { globalTurnSlots, mayStartTurn } from '../server/global-slots';

// Spec file 01, row 79 (AUD-01-079): every scheduling pass inspects the host-wide turn slots across all agents.
// Null means unbounded; a configured value is an integer maximum. AGENTDESK_MAX_ACTIVE_DELIVERIES sets it;
// unset means unbounded (previously a hidden default of 4).
it('reads the host-wide slot count: unset is unbounded, a configured integer is the max', () => {
  expect(globalTurnSlots({})).toBeNull();
  expect(globalTurnSlots({ AGENTDESK_MAX_ACTIVE_DELIVERIES: '' })).toBeNull();
  expect(globalTurnSlots({ AGENTDESK_MAX_ACTIVE_DELIVERIES: '3' })).toBe(3);
  expect(globalTurnSlots({ AGENTDESK_MAX_ACTIVE_DELIVERIES: '100' })).toBe(100);
});

it('refuses a configured value that is not a whole number of 1 or more', () => {
  for (const bad of ['0', '-2', '2.5', 'many'])
    expect(() => globalTurnSlots({ AGENTDESK_MAX_ACTIVE_DELIVERIES: bad }), bad).toThrow('AGENTDESK_MAX_ACTIVE_DELIVERIES');
});

it('a start is allowed while active turns are below the host-wide slots, and never when full', () => {
  expect(mayStartTurn(null, 500)).toBe(true);
  expect(mayStartTurn(2, 1)).toBe(true);
  expect(mayStartTurn(2, 2)).toBe(false);
});

it('the runtime drain asks the arbiter before it starts a turn', () => {
  const src = readFileSync('server/runtime.ts', 'utf8');
  expect(src).toContain('mayStartTurn(this.globalSlots, this.active.size)');
  expect(src).not.toContain('AGENTDESK_MAX_ACTIVE_DELIVERIES) || 4');
});
