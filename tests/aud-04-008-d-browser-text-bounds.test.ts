import { describe, it, expect } from 'vitest';
import {
  httpHeadersAllowed,
  textWithin,
  toolInspectionAllowed,
  BROWSER_BOUNDS,
} from '../server/browser-bounds-text';

// Spec file 04 row 008: 32 HTTP headers of 8,192 characters; 2,048-character proxy addresses; 1,024-character OAuth
// client identifiers; 4,096-character secrets; 2,048-character scopes; 10,000 tools per inspection; 2,000-character
// error descriptions.
describe('AUD-04-008-D browser text and header bounds', () => {
  it('allows 32 headers of up to 8,192 characters and refuses a 33rd', () => {
    const ok = Array.from({ length: 32 }, (_, i) => [`h${i}`, 'v'.repeat(8192)] as [string, string]);
    expect(httpHeadersAllowed(ok)).toBe(true);
    expect(httpHeadersAllowed([...ok, ['x', 'v']])).toBe(false);
    expect(httpHeadersAllowed([['h', 'v'.repeat(8193)]])).toBe(false);
  });

  it('bounds proxy addresses, OAuth client ids, secrets, scopes and error descriptions', () => {
    expect(textWithin('a'.repeat(2048), BROWSER_BOUNDS.proxyAddressChars)).toBe(true);
    expect(textWithin('a'.repeat(2049), BROWSER_BOUNDS.proxyAddressChars)).toBe(false);
    expect(textWithin('a'.repeat(1024), BROWSER_BOUNDS.oauthClientIdChars)).toBe(true);
    expect(textWithin('a'.repeat(1025), BROWSER_BOUNDS.oauthClientIdChars)).toBe(false);
    expect(textWithin('s'.repeat(4096), BROWSER_BOUNDS.secretChars)).toBe(true);
    expect(textWithin('s'.repeat(4097), BROWSER_BOUNDS.secretChars)).toBe(false);
    expect(textWithin('c'.repeat(2048), BROWSER_BOUNDS.scopeChars)).toBe(true);
    expect(textWithin('c'.repeat(2049), BROWSER_BOUNDS.scopeChars)).toBe(false);
    expect(textWithin('e'.repeat(2001), BROWSER_BOUNDS.errorDescriptionChars)).toBe(false);
  });

  it('caps one server inspection at 10,000 tools', () => {
    expect(toolInspectionAllowed(10_000)).toBe(true);
    expect(toolInspectionAllowed(10_001)).toBe(false);
  });
});
