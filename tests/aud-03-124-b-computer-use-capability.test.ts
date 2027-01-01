import { describe, it, expect } from 'vitest';
import { capabilityBadge, promoteOnApprovals } from '../server/computer-use-capability';

// Spec file 03 row 124: states Unsupported, Permissions Required, Restart Required, Starting, Ready, Error aggregate into
// Ready, Setup Required, or Unavailable. Accessibility and Screen Recording approvals promote Permissions Required to
// Restart Required or Ready. Reading recorded: Starting is Setup Required (setup not finished).
describe('AUD-03-124-B computer-use capability badge', () => {
  it('maps each state to one of the three badges', () => {
    expect(capabilityBadge('ready')).toBe('Ready');
    expect(capabilityBadge('unsupported')).toBe('Unavailable');
    expect(capabilityBadge('error')).toBe('Unavailable');
    expect(capabilityBadge('permissions-required')).toBe('Setup Required');
    expect(capabilityBadge('restart-required')).toBe('Setup Required');
    expect(capabilityBadge('starting')).toBe('Setup Required');
  });
});

describe('AUD-03-124-B approval promotion', () => {
  it('moves Permissions Required to Ready when both approvals are in and no restart is needed', () => {
    expect(promoteOnApprovals('permissions-required', { accessibility: true, screenRecording: true, restartNeeded: false })).toBe('ready');
  });

  it('moves Permissions Required to Restart Required when both approvals are in and a restart is needed', () => {
    expect(promoteOnApprovals('permissions-required', { accessibility: true, screenRecording: true, restartNeeded: true })).toBe('restart-required');
  });

  it('leaves the state alone while an approval is still missing', () => {
    expect(promoteOnApprovals('permissions-required', { accessibility: true, screenRecording: false, restartNeeded: false })).toBe('permissions-required');
  });
});
