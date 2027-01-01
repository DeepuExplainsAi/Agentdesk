import { it, expect } from 'vitest';
import { BROWSER_BOUNDS, viewportAllowed, coordinateAllowed } from '../server/browser-bounds';

// AUD-04-008-A: bounds for sidebar sections, browser tabs and addresses, typed text, coordinates, viewport, and custom
// extension servers. Each constant is pinned to the spec value.
it('every browser bound matches the spec value', () => {
  expect(BROWSER_BOUNDS).toEqual({
    sidebarSections: 100,
    sidebarSectionNameChars: 40,
    tabsPerProfile: 25,
    addressChars: 8_192,
    typedTextChars: 50_000,
    coordinateMax: 100_000,
    viewportSideMax: 16_384,
    viewportPixelsMax: 8_388_608,
    extensionServersPerUser: 100,
    extensionServersGlobalLookup: 1_000,
    extensionNameChars: 80,
    launchCommandChars: 4_096,
    launchArgs: 64,
    launchArgChars: 4_096,
    envPairs: 64,
    envKeyChars: 255,
    envValueChars: 8_192,
    httpHeaders: 32,
    httpHeaderChars: 8_192,
    proxyAddressChars: 2_048,
    oauthClientIdChars: 1_024,
    secretChars: 4_096,
    scopeChars: 2_048,
    toolsPerInspection: 10_000,
    errorDescriptionChars: 2_000,
  });
});

it('a viewport is allowed up to 16384 px per side and 8388608 physical pixels', () => {
  expect(viewportAllowed({ width: 16_384, height: 512, scale: 1 })).toBe(true);
  expect(viewportAllowed({ width: 16_385, height: 1, scale: 1 })).toBe(false);
  // 2048 * 2048 * 2 * 2 = 16777216 physical pixels: over the total.
  expect(viewportAllowed({ width: 2_048, height: 2_048, scale: 2 })).toBe(false);
  // 2048 * 1024 * 2 * 2 = 8388608: exactly at the total.
  expect(viewportAllowed({ width: 2_048, height: 1_024, scale: 2 })).toBe(true);
});

it('coordinates are bounded to 100000 in either direction', () => {
  expect(coordinateAllowed(100_000)).toBe(true);
  expect(coordinateAllowed(-100_000)).toBe(true);
  expect(coordinateAllowed(100_001)).toBe(false);
});
