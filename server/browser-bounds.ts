// AUD-04-008-A: bounds for browser, sidebar and extension-server input. Pure checks.

export const BROWSER_BOUNDS = {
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
} as const;

/** Each side at most 16384 px, and width * height * scale * scale at most 8388608 physical pixels. */
export function viewportAllowed(v: { width: number; height: number; scale: number }): boolean {
  if (v.width > BROWSER_BOUNDS.viewportSideMax || v.height > BROWSER_BOUNDS.viewportSideMax) return false;
  return v.width * v.height * v.scale * v.scale <= BROWSER_BOUNDS.viewportPixelsMax;
}

export function coordinateAllowed(value: number): boolean {
  return Math.abs(value) <= BROWSER_BOUNDS.coordinateMax;
}
