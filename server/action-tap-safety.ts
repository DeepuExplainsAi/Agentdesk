// Spec file 01 row 035: action tap capability filtering and safety. Pure.
export const INLINE_IMAGE_CHAR_LIMIT = 262_144;

export type AdvertisedTool = { name: string; internal?: boolean; experimental?: boolean };

/** Internal diagnostic calls and unreleased experimental tools are never advertised. */
export function filterToolList<T extends AdvertisedTool>(tools: T[]): T[] {
  return tools.filter((t) => !t.internal && !t.experimental);
}

/** Parallel mouse drags are refused in foreground delivery; background delivery is not limited here. */
export function dragAllowed(input: { mode: 'foreground' | 'background'; activeDrags: number }): boolean {
  return !(input.mode === 'foreground' && input.activeDrags > 0);
}

/** A file output override that is blank (whitespace only) is removed. */
export function blankFileOutputDropped(override: string): boolean {
  return override.trim().length === 0;
}

/** An inline base64 image over the limit is replaced by a short placeholder that records its size. */
export function compactInlineImage(base64: string): { compacted: boolean; value: string } {
  if (base64.length <= INLINE_IMAGE_CHAR_LIMIT) return { compacted: false, value: base64 };
  return { compacted: true, value: `[image omitted: ${base64.length} characters]` };
}

/** Every proxied result carries an explicit provenance tag. */
export function withProvenance<T extends object>(result: T): T & { provenance: 'action-tap' } {
  return { ...result, provenance: 'action-tap' as const };
}
