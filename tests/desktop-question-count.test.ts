import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { UpdateManager, type UpdateConfig } from '../desktop/update-manager';
import { unsignedManifest } from '../desktop/updates';
import { waitingQuestionCount } from '../desktop/questions-count';

// The desktop app reads the true number of waiting questions from the server it is attached to, and
// the update launch uses that number. Zero waiting allows the launch; one waiting blocks it.
const base = 'https://127.0.0.1:3001';
const csrf = 'csrf-token-for-test';

function fakeServer(questions: { status: string }[]) {
  const seen: string[] = [];
  const fetcher = async (url: string, init: RequestInit = {}) => {
    seen.push(url);
    if (url === base + '/api/session')
      return new Response(JSON.stringify({ user: { role: 'owner' }, csrf }), { status: 200 });
    if (url === base + '/api/command') {
      const headers = init.headers as Record<string, string>;
      // The server accepts a POST only when its Origin matches the origin it expects for this host.
      if (headers.Origin !== new URL(base).origin)
        return new Response(JSON.stringify({ error: 'Origin not allowed' }), { status: 403 });
      if (headers['X-CSRF-Token'] !== csrf)
        return new Response(JSON.stringify({ error: 'Same-origin JSON required' }), {
          status: 403,
        });
      const body = JSON.parse(String(init.body));
      if (body.command !== 'workspace.snapshot') return new Response('{}', { status: 400 });
      return new Response(JSON.stringify({ result: { questions } }), { status: 200 });
    }
    return new Response('{}', { status: 404 });
  };
  return { fetcher, seen };
}

let dir: string;
const pair = generateKeyPairSync('ed25519');
const publicKey = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const bytes = Buffer.from('signed installer bytes');
const body = {
  version: 2,
  platform: 'linux-x64',
  url: 'https://updates.example.test/agentdesk-2.AppImage',
  sha256: createHash('sha256').update(bytes).digest('hex'),
  size: bytes.length,
};
const manifest = {
  ...body,
  signature: sign(null, Buffer.from(unsignedManifest(body)), pair.privateKey).toString('base64'),
};
const config: UpdateConfig = {
  manifestUrl: 'https://updates.example.test/feed.json',
  publicKey,
  platform: 'linux-x64',
  current: 1,
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'desktop-questions-'));
  const manager = new UpdateManager(dir, config);
  writeFileSync(manager.artifact(manifest), bytes);
  manager.save({ pending: manifest });
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it('zero waiting questions allows the launch', async () => {
  const { fetcher, seen } = fakeServer([{ status: 'answered' }, { status: 'skipped' }]);
  const manager = new UpdateManager(dir, config);
  let launched = 0;
  const result = await manager.launch(
    false,
    async () => void launched++,
    () => waitingQuestionCount(base, fetcher),
  );
  expect(launched).toBe(1);
  expect(result).toMatchObject({ launched: true, version: 2 });
  expect(seen).toContain(base + '/api/session');
});

it('one waiting question blocks the launch with the message', async () => {
  const { fetcher } = fakeServer([{ status: 'answered' }, { status: 'pending' }]);
  const manager = new UpdateManager(dir, config);
  let launched = 0;
  await expect(
    manager.launch(
      false,
      async () => void launched++,
      () => waitingQuestionCount(base, fetcher),
    ),
  ).rejects.toThrow('a question is waiting for an answer');
  expect(launched).toBe(0);
  expect(manager.state().launched).toBeUndefined();
});

it('a session without a token leaves the count unreadable, so the launch is refused', async () => {
  const fetcher = async () => new Response(JSON.stringify({ user: null }), { status: 200 });
  const manager = new UpdateManager(dir, config);
  let launched = 0;
  await expect(
    manager.launch(
      false,
      async () => void launched++,
      () => waitingQuestionCount(base, fetcher),
    ),
  ).rejects.toThrow();
  expect(launched).toBe(0);
});
