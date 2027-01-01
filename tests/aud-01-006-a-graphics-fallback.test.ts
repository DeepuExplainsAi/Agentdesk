import { it, expect } from 'vitest';
import { graphicsSwitch } from '../desktop/graphics-fallback';

// AUD-01-006-A: the graphics fallback decision. Software rendering is chosen when hardware acceleration is turned
// off, or when the app is recovering from graphics driver instability. Otherwise hardware rendering stays on.
it('hardware acceleration on and no driver instability keeps hardware rendering', () => {
  expect(graphicsSwitch({ hardwareAccelerationEnabled: true, recoveringFromDriverInstability: false })).toBe('hardware');
});

it('hardware acceleration off selects software rendering', () => {
  expect(graphicsSwitch({ hardwareAccelerationEnabled: false, recoveringFromDriverInstability: false })).toBe('software');
});

it('recovering from driver instability selects software rendering even when enabled', () => {
  expect(graphicsSwitch({ hardwareAccelerationEnabled: true, recoveringFromDriverInstability: true })).toBe('software');
});
