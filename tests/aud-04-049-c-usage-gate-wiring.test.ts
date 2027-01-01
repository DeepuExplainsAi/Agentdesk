import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// AUD-04-049-C: the provider account loop consults the usage limit gate before each tuple and registers the hold on a
// rate limit (known or missing reset) and on a refused credential (doubling hold).
const source = readFileSync(new URL('../server/providers.ts', import.meta.url), 'utf8');

it('imports the shared gate instance', () => {
  expect(source).toContain("import { usageLimitGate } from './usage-limit-gate';");
});

it('skips a held provider-account-model tuple before calling the provider', () => {
  expect(source).toMatch(/usageLimitGate\.isHeld\(p\.id, gateAccount, candidate\.model, Date\.now\(\)\)/);
});

it('registers a missing reset for a rate limit with no reset time, and a doubling hold for refused credentials', () => {
  // Retry-After is a relative delay held by providerCooldown (AUD-04-081-B), so the gate does not add its grace to it.
  expect(source).toContain("e.retryAfterMs === undefined)\n              usageLimitGate.register(p.id, gateAccount, candidate.model, { kind: 'missing-reset' }, Date.now());");
  expect(source).toContain('usageLimitGate.registerCredentialFailure(p.id, gateAccount, candidate.model, Date.now())');
});
