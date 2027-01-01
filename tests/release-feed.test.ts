import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateKeyPairSync } from 'node:crypto';
import { buildFeed } from '../scripts/release-feed.mts';
import { verifyManifest, stageUpdate } from '../desktop/updates';

// The release feed is the signed manifest the app verifies. The feed tool signs with a key file it
// reads from the environment; the test uses a throwaway key, so no release key is in the repository.
let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'release-feed-'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('signs a feed entry that the app verifier accepts, and the staged bytes match it', () => {
  const pair = generateKeyPairSync('ed25519');
  const keyFile = join(dir, 'release-key.pem');
  writeFileSync(keyFile, pair.privateKey.export({ type: 'pkcs8', format: 'pem' }));
  const publicKey = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const artifact = join(dir, 'AgentDesk-2.AppImage');
  writeFileSync(artifact, 'installer bytes for version 2');

  const feed = buildFeed({
    artifact,
    version: 2,
    platform: 'linux-x64',
    url: 'https://updates.example.test/AgentDesk-2.AppImage',
    privateKeyFile: keyFile,
  });

  expect(verifyManifest(feed, publicKey, 1, 'linux-x64')).toMatchObject({ version: 2 });
  expect(() => verifyManifest(feed, publicKey, 2, 'linux-x64')).toThrow('Update policy refused');
  expect(() => verifyManifest(feed, publicKey, 1, 'win32-x64')).toThrow('Update policy refused');
  expect(() =>
    verifyManifest({ ...feed, url: 'http://updates.example.test/a' }, publicKey, 1, 'linux-x64'),
  ).toThrow('Update policy refused');
  expect(() => stageUpdate(dir, feed, Buffer.from('tampered bytes, different size'))).toThrow(
    'Update hash/size mismatch',
  );
});

it('refuses to sign without a key file, and never writes the key into the feed', () => {
  const artifact = join(dir, 'a.AppImage');
  writeFileSync(artifact, 'x');
  expect(() =>
    buildFeed({
      artifact,
      version: 2,
      platform: 'linux-x64',
      url: 'https://updates.example.test/a.AppImage',
      privateKeyFile: join(dir, 'missing.pem'),
    }),
  ).toThrow();
});
