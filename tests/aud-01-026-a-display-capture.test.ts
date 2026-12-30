import { describe, it, expect } from 'vitest';
import { displayCaptureDecision } from '../server/display-capture-binding';

// Spec file 01 row 026: display-capture requests bind to the target tab's main frame, never raise an OS picker.
describe('AUD-01-026-A display capture binding', () => {
  it('binds a request from the main frame of the target tab', () => {
    expect(displayCaptureDecision({ requestFrameId: 'top', mainFrameId: 'top', tabId: 't1' })).toEqual({
      action: 'bind-main-frame',
      tabId: 't1',
    });
  });

  it('denies a request from a nested frame instead of binding it', () => {
    expect(displayCaptureDecision({ requestFrameId: 'child-2', mainFrameId: 'top', tabId: 't1' })).toEqual({
      action: 'deny',
    });
  });

  it('never returns a picker action', () => {
    const decisions = [
      displayCaptureDecision({ requestFrameId: 'top', mainFrameId: 'top', tabId: 't1' }).action,
      displayCaptureDecision({ requestFrameId: 'x', mainFrameId: 'top', tabId: 't1' }).action,
    ];
    expect(decisions).not.toContain('picker');
  });
});
