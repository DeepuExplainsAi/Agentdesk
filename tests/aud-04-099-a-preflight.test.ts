import { it, expect } from 'vitest';
import { preflight, type PreflightInput } from '../server/remote-preflight';

// AUD-04-099-A: pre-flight checks that block a remote desktop session start with an actionable reason code.
const ok: PreflightInput = {
  hostOnline: true,
  binaryPresentAndValid: true,
  linuxNeedsCompatibleDisplay: false,
  linuxDisplayCompatible: true,
  screenRecordingGranted: true,
  accessibilityGranted: true,
  hostProtocolVersion: 3,
  clientProtocolVersion: 3,
  activeSessions: 1,
  maxSessions: 2,
};

it('a healthy host passes every check', () => {
  expect(preflight(ok)).toEqual([]);
});

it('an offline host blocks with host_offline', () => {
  expect(preflight({ ...ok, hostOnline: false }).map((b) => b.code)).toEqual(['host_offline']);
});

it('a missing or corrupt host binary blocks with binary_missing', () => {
  expect(preflight({ ...ok, binaryPresentAndValid: false }).map((b) => b.code)).toEqual(['binary_missing']);
});

it('unattended capture on an incompatible Linux display blocks with display_incompatible', () => {
  expect(
    preflight({ ...ok, linuxNeedsCompatibleDisplay: true, linuxDisplayCompatible: false }).map((b) => b.code),
  ).toEqual(['display_incompatible']);
  expect(preflight({ ...ok, linuxNeedsCompatibleDisplay: false, linuxDisplayCompatible: false })).toEqual([]);
});

it('ungranted screen recording or accessibility permission blocks with the matching code', () => {
  expect(preflight({ ...ok, screenRecordingGranted: false }).map((b) => b.code)).toEqual(['screen_recording_denied']);
  expect(preflight({ ...ok, accessibilityGranted: false }).map((b) => b.code)).toEqual(['accessibility_denied']);
});

it('a protocol mismatch blocks and names which side must update', () => {
  expect(preflight({ ...ok, hostProtocolVersion: 2 })).toEqual([
    expect.objectContaining({ code: 'protocol_mismatch', update: 'host' }),
  ]);
  expect(preflight({ ...ok, clientProtocolVersion: 2 })).toEqual([
    expect.objectContaining({ code: 'protocol_mismatch', update: 'client' }),
  ]);
});

it('full session slots block with session_slots_full', () => {
  expect(preflight({ ...ok, activeSessions: 2 }).map((b) => b.code)).toEqual(['session_slots_full']);
});

it('every blocker carries a one-line guidance message', () => {
  const all = preflight({
    ...ok,
    hostOnline: false,
    binaryPresentAndValid: false,
    screenRecordingGranted: false,
    accessibilityGranted: false,
    activeSessions: 2,
  });
  expect(all.length).toBe(5);
  for (const b of all) expect(b.guidance.length).toBeGreaterThan(10);
});
