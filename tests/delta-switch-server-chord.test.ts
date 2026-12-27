import { it, expect } from 'vitest';
import { switchServerChord, switchServerIndex } from '../shared/user-behavior';

// 0.96.7 delta (DLT-MOD-14): Switch Server fixed chord.
// macOS: Command + Control + digit 1..9. Windows and Linux: Control + Shift + digit 1..9.

it('labels the macOS chord as Command+Control+n for 1 to 9', () => {
  for (let n = 1; n <= 9; n++) expect(switchServerChord('macos', n)).toBe(`Command+Control+${n}`);
  expect(switchServerChord('macos', 0)).toBeNull();
  expect(switchServerChord('macos', 10)).toBeNull();
});

it('labels the Windows and Linux chord as Control+Shift+n for 1 to 9', () => {
  for (const platform of ['windows', 'linux'] as const)
    for (let n = 1; n <= 9; n++) expect(switchServerChord(platform, n)).toBe(`Control+Shift+${n}`);
  expect(switchServerChord('linux', 0)).toBeNull();
});

it('reads the server index from a macOS keydown and ignores other modifier sets', () => {
  const base = { key: '3', code: 'Digit3', ctrlKey: true, metaKey: true, shiftKey: false, altKey: false };
  expect(switchServerIndex('macos', base)).toBe(3);
  expect(switchServerIndex('macos', { ...base, shiftKey: true })).toBeNull();
  expect(switchServerIndex('macos', { ...base, metaKey: false })).toBeNull();
  expect(switchServerIndex('macos', { ...base, key: '0', code: 'Digit0' })).toBeNull();
});

it('reads the server index from a Windows or Linux keydown', () => {
  const base = { key: '9', code: 'Digit9', ctrlKey: true, metaKey: false, shiftKey: true, altKey: false };
  expect(switchServerIndex('windows', base)).toBe(9);
  expect(switchServerIndex('linux', base)).toBe(9);
  expect(switchServerIndex('windows', { ...base, metaKey: true })).toBeNull();
  expect(switchServerIndex('windows', { ...base, shiftKey: false })).toBeNull();
});
