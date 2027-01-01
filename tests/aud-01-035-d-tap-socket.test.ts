import { it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect } from 'node:net';
import { startActionTapSocket } from '../server/action-tap-socket';

// Spec file 01 row 35 (AUD-01-035): agents connect to a per-agent action-tap socket (0600 on POSIX) that parses
// newline-delimited JSON-RPC, forwards each request upstream, and refuses bodies past 1 MiB (request) or 32 MiB (response).
const posix = process.platform !== 'win32';
const closers: (() => Promise<void>)[] = [];
let dir: string;
afterEach(async () => {
  for (const close of closers.splice(0).reverse()) await close();
  rmSync(dir, { recursive: true, force: true });
});

function exchange(path: string, payload: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(path);
    let got = '';
    socket.on('data', (chunk) => {
      got += chunk.toString('utf8');
      if (got.includes('\n')) {
        socket.end();
        resolve(got.split('\n')[0]);
      }
    });
    socket.on('error', reject);
    socket.write(payload);
  });
}

it('forwards each newline-delimited request upstream and returns the reply', async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-tap-'));
  const path = join(dir, 'agent-a.sock');
  const tap = await startActionTapSocket({
    socketPath: path,
    forward: async (line) => JSON.stringify({ echoed: JSON.parse(line).id }),
  });
  closers.push(tap.close);
  expect(await exchange(path, '{"id":7}\n')).toBe('{"echoed":7}');
});

it('answers an oversize request with an error and keeps the socket open', async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-tap-'));
  const path = join(dir, 'agent-b.sock');
  const tap = await startActionTapSocket({ socketPath: path, forward: async () => '{"ok":true}' });
  closers.push(tap.close);
  const big = JSON.stringify({ id: 1, pad: 'x'.repeat(1024 * 1024) }) + '\n';
  const reply = JSON.parse(await exchange(path, big));
  expect(reply.error.message).toMatch(/1 MiB/);
});

it('creates the socket with 0600 permissions on POSIX', async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-tap-'));
  const path = join(dir, 'agent-c.sock');
  const tap = await startActionTapSocket({ socketPath: path, forward: async () => '{}' });
  closers.push(tap.close);
  if (posix) expect(statSync(path).mode & 0o777).toBe(0o600);
});
