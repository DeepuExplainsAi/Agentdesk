import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

// The release control is a source contract: it appears only while the lease is held, it calls the
// one release command after confirmation, and its three labels exist in every catalogue.
const depth = readFileSync('src/components/Depth.tsx', 'utf8');
const keys = ['r19LeaseHeld', 'r19ReleaseLease', 'r19ReleaseLeaseConfirm'];

it('shows the release control only while the provider lease is held', () => {
  expect(depth).toMatch(/<Show when=\{[^}]*leaseHeld\}>[\s\S]*?r19ReleaseLease/);
});

it('calls runner.releaseLease with the provider id only after the operator confirms', () => {
  expect(depth).toMatch(
    /window\.confirm\(tr\('r19ReleaseLeaseConfirm'\)\)[\s\S]*?run\('runner\.releaseLease', \{ id: p\.id \}\)/,
  );
});

it('has every release label in each of the twelve catalogues, with English text not reused in hi, es or de', () => {
  const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
  for (const file of readdirSync('src/locales').filter((f) => f.endsWith('.json'))) {
    const catalogue = JSON.parse(readFileSync(`src/locales/${file}`, 'utf8'));
    for (const key of keys) {
      expect(typeof catalogue[key], `${file} ${key}`).toBe('string');
      expect(catalogue[key].length, `${file} ${key}`).toBeGreaterThan(0);
      if (['hi.json', 'es.json', 'de.json'].includes(file))
        expect(catalogue[key], `${file} ${key}`).not.toBe(en[key]);
    }
  }
});
