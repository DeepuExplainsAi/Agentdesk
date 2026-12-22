import { it, expect } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { preflightHolds } from '../server/preflight-decision';
import { providerSignedIn } from '../server/provider-sign-in';

// Spec file 01 section 7.2 (AUD-03-112): the sign-in hold applies when the provider has no credential.
const idle = { conversationActive: false, providerHeld: false, previewPending: false, compacting: false };

it('a provider with no credential holds the lane at sign-in; a signed-in provider does not', () => {
  expect(preflightHolds({ ...idle, signedOut: true }).has('sign-in')).toBe(true);
  expect(preflightHolds({ ...idle, signedOut: false }).has('sign-in')).toBe(false);
  expect(preflightHolds(idle).has('sign-in')).toBe(false);
});

it('a provider counts as signed in when it is environment-managed or has a key in its pool', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ad-sign-in-'));
  const store = new Store(dir);
  try {
    const secrets = new Secrets(store);
    store.put('providers', { id: 'env-p', name: 'Env', environmentManaged: true, models: [] } as any);
    store.put('providers', { id: 'pool-p', name: 'Pool', environmentManaged: false, models: [] } as any);
    store.put('providers', { id: 'demo', name: 'Offline demo', kind: 'demo', models: [], environmentManaged: false } as any);
    store.put('providers', { id: 'none-p', name: 'None', environmentManaged: false, models: [] } as any);
    expect(providerSignedIn(store, secrets, 'env-p')).toBe(true);
    expect(providerSignedIn(store, secrets, 'pool-p')).toBe(false);
    secrets.set('pool-pool-p', JSON.stringify(['key-1']));
    expect(providerSignedIn(store, secrets, 'pool-p')).toBe(true);
    expect(providerSignedIn(store, secrets, 'none-p')).toBe(false);
    expect(providerSignedIn(store, secrets, 'demo')).toBe(true);
    expect(providerSignedIn(store, secrets, 'missing')).toBe(false);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
