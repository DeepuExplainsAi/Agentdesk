// AUD-01-028-A: video recording size caps. Pure helpers; the caller supplies byte counts.

export const REC_GRACEFUL_BYTES = 90 * 1024 * 1024;
export const REC_HARD_BYTES = 100 * 1024 * 1024;
export const REC_COMBINED_BYTES = 200 * 1024 * 1024;

export function recordingSizeAction(bytes: number): 'continue' | 'graceful_stop' | 'hard_cutoff' {
  if (bytes >= REC_HARD_BYTES) return 'hard_cutoff';
  if (bytes >= REC_GRACEFUL_BYTES) return 'graceful_stop';
  return 'continue';
}

/** True when adding addBytes keeps the combined footprint of all active recordings within 200 MiB. */
export function combinedFootprintFits(currentTotalBytes: number, addBytes: number): boolean {
  return currentTotalBytes + addBytes <= REC_COMBINED_BYTES;
}
