import { it, expect } from 'vitest';
import { mkdtempSync, rmSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Store } from '../server/db';
import { Secrets } from '../server/secrets';
import { phoneLinkService } from '../server/phone-link-store';

// Spec file 00 row 245 (AUD-00-245), slice G: the phone link survives a restart. The linked state is stored in the database;
// the link key is sealed by the secret store; a pairing in progress lives only in memory, so a restart drops it.
const open = (dir: string) => {
  const store = new Store(dir);
  return { store, secrets: new Secrets(store) };
};
const fresh = () => mkdtempSync(join(tmpdir(), 'ad-phone-link-'));

it('a linked phone survives a restart and reopens with its key', () => {
  const dir = fresh();
  try {
    const a = open(dir);
    const svc = phoneLinkService(a.store, a.secrets);
    const code = svc.startPairing(Date.now());
    svc.confirm(code.code, 'phone-key-1', Date.now());
    a.store.close();
    const b = open(dir);
    const again = phoneLinkService(b.store, b.secrets);
    expect(again.state).toBe('linked');
    expect(again.linkKey()).toBe('phone-key-1');
    b.store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('the link key is not written to the data folder in plaintext', () => {
  const dir = fresh();
  try {
    const a = open(dir);
    const svc = phoneLinkService(a.store, a.secrets);
    const code = svc.startPairing(Date.now());
    svc.confirm(code.code, 'phone-key-plain-check', Date.now());
    a.store.close();
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isFile()) expect(readFileSync(path).includes('phone-key-plain-check')).toBe(false);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('revoking removes the key and the revoked state survives a restart', () => {
  const dir = fresh();
  try {
    const a = open(dir);
    const svc = phoneLinkService(a.store, a.secrets);
    const code = svc.startPairing(Date.now());
    svc.confirm(code.code, 'phone-key-2', Date.now());
    svc.revoke();
    expect(svc.linkKey()).toBe('');
    a.store.close();
    const b = open(dir);
    const again = phoneLinkService(b.store, b.secrets);
    expect(again.state).toBe('revoked');
    expect(again.linkKey()).toBe('');
    b.store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

it('a pairing in progress is not kept across a restart', () => {
  const dir = fresh();
  try {
    const a = open(dir);
    const svc = phoneLinkService(a.store, a.secrets);
    svc.startPairing(Date.now());
    expect(svc.state).toBe('pairing');
    a.store.close();
    const b = open(dir);
    expect(phoneLinkService(b.store, b.secrets).state).toBe('unpaired');
    b.store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
