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

// AUD-04-008-B: entry checks built on BROWSER_BOUNDS.
export function sidebarSectionAllowed(input: { sectionCount: number; name: string }): boolean {
  if (input.sectionCount >= BROWSER_BOUNDS.sidebarSections) return false;
  return [...input.name].length >= 1 && [...input.name].length <= BROWSER_BOUNDS.sidebarSectionNameChars;
}

/** The count is the tabs already open in one profile; a new tab is allowed while fewer than the cap are open. */
export function tabAllowed(openTabsInProfile: number): boolean {
  return openTabsInProfile < BROWSER_BOUNDS.tabsPerProfile;
}

export function typedTextAllowed(text: string): boolean {
  return [...text].length <= BROWSER_BOUNDS.typedTextChars;
}

/** The count is the custom extension servers the user already has. */
export function extensionServerAllowed(serversForUser: number): boolean {
  return serversForUser < BROWSER_BOUNDS.extensionServersPerUser;
}

export function launchAllowed(input: { command: string; args: string[]; env: Record<string, string> }): boolean {
  if (input.command.length > BROWSER_BOUNDS.launchCommandChars) return false;
  if (input.args.length > BROWSER_BOUNDS.launchArgs) return false;
  if (input.args.some((a) => a.length > BROWSER_BOUNDS.launchArgChars)) return false;
  const pairs = Object.entries(input.env);
  if (pairs.length > BROWSER_BOUNDS.envPairs) return false;
  return pairs.every(([k, v]) => k.length <= BROWSER_BOUNDS.envKeyChars && v.length <= BROWSER_BOUNDS.envValueChars);
}

// AUD-03-096-A: a picture-in-picture rectangle has a positive size within the viewport limits, and its origin inside
// the coordinate bound.
export function pipRectAllowed(r: { x: number; y: number; width: number; height: number }): boolean {
  if (!Number.isInteger(r.width) || !Number.isInteger(r.height)) return false;
  if (r.width < 1 || r.height < 1) return false;
  if (!coordinateAllowed(r.x) || !coordinateAllowed(r.y)) return false;
  return viewportAllowed({ width: r.width, height: r.height, scale: 1 });
}
