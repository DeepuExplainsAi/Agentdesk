import { it, expect } from 'vitest';
import { checkScanCaps, SCAN_MAX_NODES, SCAN_MAX_ELEMENTS, SCAN_MAX_BYTES } from '../server/accessibility-scan-caps';

// AUD-04-068-B: accessibility scans stop at 10000 DOM nodes, 200 output elements, or a 131072-byte (128 KB) payload.
it('the scan caps match the spec', () => {
  expect(SCAN_MAX_NODES).toBe(10_000);
  expect(SCAN_MAX_ELEMENTS).toBe(200);
  expect(SCAN_MAX_BYTES).toBe(131_072);
});

it('a scan within every cap is complete', () => {
  expect(checkScanCaps({ nodes: 10_000, elements: 200, bytes: 131_072 })).toEqual({ complete: true });
});

it('each cap that is passed truncates the scan and names the cap', () => {
  expect(checkScanCaps({ nodes: 10_001, elements: 1, bytes: 1 })).toEqual({ complete: false, cap: 'nodes' });
  expect(checkScanCaps({ nodes: 1, elements: 201, bytes: 1 })).toEqual({ complete: false, cap: 'elements' });
  expect(checkScanCaps({ nodes: 1, elements: 1, bytes: 131_073 })).toEqual({ complete: false, cap: 'bytes' });
});
