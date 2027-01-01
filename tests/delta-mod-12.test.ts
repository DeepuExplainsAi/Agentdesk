import { it, expect } from 'vitest';
import { preflight, type PreflightInput } from '../server/remote-preflight';

// 0.96.7 delta (DLT-MOD-12): accessibility guidance names the renamed macOS 27 label
// "System and App Protection Override".
const ok = {
  hostOnline: true,
  binaryPresentAndValid: true,
  linuxNeedsCompatibleDisplay: false,
  linuxDisplayCompatible: true,
  screenRecordingGranted: true,
  accessibilityGranted: true,
  hostProtocolVersion: 1,
  clientProtocolVersion: 1,
  activeSessions: 0,
} as PreflightInput;

it('names the renamed label in accessibility guidance on macOS 27', () => {
  const blocks = preflight({ ...ok, accessibilityGranted: false, macosMajor: 27 });
  const block = blocks.find((b) => b.code === 'accessibility_denied');
  expect(block?.guidance).toContain('System and App Protection Override');
});

it('keeps the generic accessibility guidance before macOS 27', () => {
  const block = preflight({ ...ok, accessibilityGranted: false, macosMajor: 26 }).find(
    (b) => b.code === 'accessibility_denied',
  );
  expect(block?.guidance).not.toContain('System and App Protection Override');
  expect(preflight({ ...ok, accessibilityGranted: false }).find((b) => b.code === 'accessibility_denied')).toBeTruthy();
});
