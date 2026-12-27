// AUD-04-068-B: caps on one accessibility scan. Pure check; the caller counts nodes, elements and serialized bytes.

export const SCAN_MAX_NODES = 10_000;
export const SCAN_MAX_ELEMENTS = 200;
export const SCAN_MAX_BYTES = 131_072;

export function checkScanCaps(scan: {
  nodes: number;
  elements: number;
  bytes: number;
}): { complete: true } | { complete: false; cap: 'nodes' | 'elements' | 'bytes' } {
  if (scan.nodes > SCAN_MAX_NODES) return { complete: false, cap: 'nodes' };
  if (scan.elements > SCAN_MAX_ELEMENTS) return { complete: false, cap: 'elements' };
  if (scan.bytes > SCAN_MAX_BYTES) return { complete: false, cap: 'bytes' };
  return { complete: true };
}
