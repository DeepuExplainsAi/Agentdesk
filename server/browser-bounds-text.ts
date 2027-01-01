// Spec file 04 row 008: text, header and inspection bounds for browser and extension servers. Pure.
import { BROWSER_BOUNDS } from './browser-bounds';

export { BROWSER_BOUNDS };

/** Length check for one text value. */
export function textWithin(value: string, max: number): boolean {
  return value.length <= max;
}

/** Up to 32 headers; each value at most 8,192 characters. */
export function httpHeadersAllowed(headers: [string, string][]): boolean {
  if (headers.length > BROWSER_BOUNDS.httpHeaders) return false;
  return headers.every(([, value]) => textWithin(value, BROWSER_BOUNDS.httpHeaderChars));
}

/** One server inspection lists at most 10,000 tools. */
export function toolInspectionAllowed(count: number): boolean {
  return count <= BROWSER_BOUNDS.toolsPerInspection;
}
