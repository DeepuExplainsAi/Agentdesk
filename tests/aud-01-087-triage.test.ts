import { it, expect } from 'vitest';
import { TRIAGE_LIMITS, checkTriageInput, parseTriageDecision } from '../server/channel-triage';

// Spec file 01 row 87 (AUD-01-087): unaddressed channel messages go to a schema-validated router with a 600-character
// text cap, a 20 KB payload cap and a 120 KB context cap. The router answers with exact member IDs, an active task
// link, or idle; anything else is rejected.
it('the caps match the spec', () => {
  expect(TRIAGE_LIMITS).toEqual({ textChars: 600, payloadBytes: 20 * 1024, contextBytes: 120 * 1024 });
});

it('input over a cap is refused with the field that is too large', () => {
  expect(checkTriageInput({ text: 'a'.repeat(600), payload: '{}', context: '' })).toEqual({ ok: true });
  expect(checkTriageInput({ text: 'a'.repeat(601), payload: '{}', context: '' })).toEqual({ ok: false, field: 'text' });
  expect(checkTriageInput({ text: 'ok', payload: 'x'.repeat(20 * 1024 + 1), context: '' })).toEqual({
    ok: false,
    field: 'payload',
  });
  expect(checkTriageInput({ text: 'ok', payload: '{}', context: 'x'.repeat(120 * 1024 + 1) })).toEqual({
    ok: false,
    field: 'context',
  });
});

it('a route decision must name only channel members, once each', () => {
  const members = ['ada', 'bob'];
  expect(parseTriageDecision({ decision: 'route', targets: ['ada'] }, members)).toEqual({ decision: 'route', targets: ['ada'] });
  expect(parseTriageDecision({ decision: 'route', targets: ['ada', 'ada'] }, members)).toBeNull();
  expect(parseTriageDecision({ decision: 'route', targets: ['mallory'] }, members)).toBeNull();
});

it('task and idle decisions are accepted; unknown decisions and extra fields are rejected', () => {
  const members = ['ada'];
  expect(parseTriageDecision({ decision: 'task', taskId: 'task-1' }, members)).toEqual({ decision: 'task', taskId: 'task-1' });
  expect(parseTriageDecision({ decision: 'idle' }, members)).toEqual({ decision: 'idle' });
  expect(parseTriageDecision({ decision: 'dance' }, members)).toBeNull();
  expect(parseTriageDecision({ decision: 'idle', extra: true }, members)).toBeNull();
  expect(parseTriageDecision('idle', members)).toBeNull();
});
