import { it, expect } from 'vitest';
import { meetingWaitState, GUEST_FORM_TIMEOUT_MS, HOST_ADMISSION_TIMEOUT_MS } from '../server/meeting-wait';

// 0.96.7 delta (DLT-ERR-14): online video meeting wait timeouts.
// Guest form times out at 45 seconds; host admission times out at 3 minutes.
it('uses 45 seconds for the guest form and 3 minutes for host admission', () => {
  expect(GUEST_FORM_TIMEOUT_MS).toBe(45_000);
  expect(HOST_ADMISSION_TIMEOUT_MS).toBe(180_000);
});

it('times out the guest form at 45 seconds, not before', () => {
  expect(meetingWaitState('guest_form', 44_999)).toBe('waiting');
  expect(meetingWaitState('guest_form', 45_000)).toBe('timed_out');
});

it('times out host admission at 3 minutes, not before', () => {
  expect(meetingWaitState('host_admission', 179_999)).toBe('waiting');
  expect(meetingWaitState('host_admission', 180_000)).toBe('timed_out');
});
