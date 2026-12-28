import { it, expect } from 'vitest';
import {
  sidebarSectionAllowed,
  tabAllowed,
  typedTextAllowed,
  extensionServerAllowed,
  launchAllowed,
} from '../server/browser-bounds';

// AUD-04-008-B: enforce the entry limits from AUD-04-008 (values in BROWSER_BOUNDS, already tested in 008-A).
it('limits sidebar sections to 100 and section names to 40 characters', () => {
  expect(sidebarSectionAllowed({ sectionCount: 99, name: 'a'.repeat(40) })).toBe(true);
  expect(sidebarSectionAllowed({ sectionCount: 100, name: 'x' })).toBe(false);
  expect(sidebarSectionAllowed({ sectionCount: 0, name: 'a'.repeat(41) })).toBe(false);
});

it('limits browser tabs to 25 per profile', () => {
  expect(tabAllowed(24)).toBe(true);
  expect(tabAllowed(25)).toBe(false);
});

it('limits typed browser text to 50000 characters', () => {
  expect(typedTextAllowed('a'.repeat(50_000))).toBe(true);
  expect(typedTextAllowed('a'.repeat(50_001))).toBe(false);
});

it('limits custom extension servers to 100 per user', () => {
  expect(extensionServerAllowed(99)).toBe(true);
  expect(extensionServerAllowed(100)).toBe(false);
});

it('limits launch commands to 4096 characters, 64 arguments and 64 environment pairs', () => {
  expect(launchAllowed({ command: 'c'.repeat(4_096), args: [], env: {} })).toBe(true);
  expect(launchAllowed({ command: 'c'.repeat(4_097), args: [], env: {} })).toBe(false);
  expect(launchAllowed({ command: 'c', args: Array(64).fill('a'), env: {} })).toBe(true);
  expect(launchAllowed({ command: 'c', args: Array(65).fill('a'), env: {} })).toBe(false);
  const env = Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`K${i}`, 'v']));
  expect(launchAllowed({ command: 'c', args: [], env })).toBe(false);
});
