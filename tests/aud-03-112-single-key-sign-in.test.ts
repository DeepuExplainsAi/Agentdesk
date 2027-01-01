import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { providerSignedIn } from '../server/provider-sign-in';

// Spec file 01 section 7.2 (AUD-03-112): a provider saved with a single API key (provider.save apiKey, stored as
// 'provider-<id>') is signed in. Without this, the sign-in hold would park that provider's lanes forever.
it('a provider saved with a single API key counts as signed in', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-single-key-'));
  const store = new Store(dir);
  try {
    const secrets = new Secrets(store);
    store.put('providers', { id: 'single-p', name: 'Single', environmentManaged: false, models: [], hasKey: true } as any);
    secrets.set('provider-single-p', 'sk-single-key');
    expect(providerSignedIn(store, secrets, 'single-p')).toBe(true);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a provider with neither a single key nor a pool key stays signed out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-no-key-'));
  const store = new Store(dir);
  try {
    const secrets = new Secrets(store);
    store.put('providers', { id: 'bare-p', name: 'Bare', environmentManaged: false, models: [], hasKey: false } as any);
    expect(providerSignedIn(store, secrets, 'bare-p')).toBe(false);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
