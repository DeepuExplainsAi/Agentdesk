import { it, expect } from 'vitest';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';

// Spec file 03 row 159 (AUD-03-076), slice A: provider credential envelopes (provider- and pool- ids) are capped
// at 64 KiB. Other secrets keep the 4 MiB cap in server/secrets.ts.
const KIB = 1024;

it('a provider envelope at exactly 64 KiB is stored and one byte more is refused', () => {
  const secrets = new Secrets(new Store(mkdtempSync(join(tmpdir(), 'ad-076a-'))));
  const exact = 'k'.repeat(64 * KIB);
  secrets.set('provider-acme', exact);
  expect(secrets.get('provider-acme')).toBe(exact);
  expect(() => secrets.set('provider-acme', 'k'.repeat(64 * KIB + 1))).toThrow(/too large/);
});

it('the 64 KiB cap also covers pool envelopes', () => {
  const secrets = new Secrets(new Store(mkdtempSync(join(tmpdir(), 'ad-076a-'))));
  expect(() => secrets.set('pool-acme', 'k'.repeat(64 * KIB + 1))).toThrow(/too large/);
  secrets.set('pool-acme', 'k'.repeat(64 * KIB));
  expect(secrets.get('pool-acme')).toHaveLength(64 * KIB);
});

it('non-provider secrets keep the 4 MiB cap', () => {
  const secrets = new Secrets(new Store(mkdtempSync(join(tmpdir(), 'ad-076a-'))));
  secrets.set('mail-config', 'm'.repeat(100 * KIB));
  expect(secrets.get('mail-config')).toHaveLength(100 * KIB);
  expect(() => secrets.set('mail-config', 'm'.repeat(4 * 1024 * 1024 + 1))).toThrow(/too large/);
});
