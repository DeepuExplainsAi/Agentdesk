/** Resolve a selected palette token only when saving a preference to the validated API. */
export function paletteColor(cssVariable: string) {
  const name = /^var\((--[a-zA-Z0-9_-]+)\)$/.exec(cssVariable)?.[1];
  return name ? getComputedStyle(document.documentElement).getPropertyValue(name).trim() : '';
}
