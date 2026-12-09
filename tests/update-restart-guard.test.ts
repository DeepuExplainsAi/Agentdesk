import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { UpdateManager, type UpdateConfig } from '../desktop/update-manager';

// The update never starts an installer, and so never restarts the app, while a question waits for an
// answer. If the waiting count cannot be read, the launch is refused too.
let dir: string;
const config: UpdateConfig = {
  manifestUrl: 'https://updates.example.test/feed.json',
  publicKey: 'unused-in-launch',
  platform: 'linux-x64',
  current: 1,
};
const bytes = Buffer.from('signed installer bytes');
const manifest = {
  version: 2,
  platform: 'linux-x64',
  url: 'https://updates.example.test/agentdesk-2.AppImage',
  sha256: createHash('sha256').update(bytes).digest('hex'),
  size: bytes.length,
  signature: 'unused-in-launch',
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'update-guard-'));
  const manager = new UpdateManager(dir, config);
  writeFileSync(manager.artifact(manifest), bytes);
  manager.save({ pending: manifest });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('refuses to launch the installer while a question waits, and records nothing', async () => {
  const manager = new UpdateManager(dir, config);
  let launched = 0;
  await expect(
    manager.launch(
      false,
      async () => void launched++,
      async () => 1,
    ),
  ).rejects.toThrow('a question is waiting');
  expect(launched).toBe(0);
  expect(manager.state().launched).toBeUndefined();
});

it('refuses to launch when the waiting count cannot be read', async () => {
  const manager = new UpdateManager(dir, config);
  let launched = 0;
  await expect(
    manager.launch(
      false,
      async () => void launched++,
      async () => {
        throw new Error('store unavailable');
      },
    ),
  ).rejects.toThrow();
  expect(launched).toBe(0);
});

it('launches once no question waits', async () => {
  const manager = new UpdateManager(dir, config);
  let launched = 0;
  const result = await manager.launch(
    false,
    async () => void launched++,
    async () => 0,
  );
  expect(launched).toBe(1);
  expect(result).toMatchObject({ launched: true, version: 2 });
});
