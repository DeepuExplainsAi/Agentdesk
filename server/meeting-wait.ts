// 0.96.7 delta (DLT-ERR-14): wait timeouts for online video meetings.
export const GUEST_FORM_TIMEOUT_MS = 45_000;
export const HOST_ADMISSION_TIMEOUT_MS = 180_000;

export type MeetingWaitKind = 'guest_form' | 'host_admission';

export function meetingWaitState(kind: MeetingWaitKind, elapsedMs: number): 'waiting' | 'timed_out' {
  const limit = kind === 'guest_form' ? GUEST_FORM_TIMEOUT_MS : HOST_ADMISSION_TIMEOUT_MS;
  return elapsedMs >= limit ? 'timed_out' : 'waiting';
}
