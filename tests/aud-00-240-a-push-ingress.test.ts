import { it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect } from 'node:net';
import { startPushIngress } from '../server/push-ingress';

// Spec file 00 row 240 (AUD-00-240): a persistent local socket receives webhook and wake pings and sends a periodic
// heartbeat to every connected client. Pings of other kinds and malformed lines are ignored.
const posix = process.platform !== 'win32';
let dir = '';
let close: (() => Promise<void>) | undefined;
afterEach(async () => {
  await close?.();
  close = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = '';
});

it('receives wake and webhook pings and ignores other kinds and malformed lines', async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-push-'));
  const path = join(dir, 'push.sock');
  const pings: string[] = [];
  const ingress = await startPushIngress({ socketPath: path, heartbeatMs: 10_000, onPing: (kind) => pings.push(kind) });
  close = ingress.close;
  if (posix) expect(statSync(path).mode & 0o777).toBe(0o600);
  const client = connect(path);
  await new Promise((done) => client.once('connect', done));
  client.write('{"kind":"wake"}\n{"kind":"webhook"}\n{"kind":"other"}\nnot json\n');
  await new Promise((done) => setTimeout(done, 100));
  client.destroy();
  expect(pings).toEqual(['wake', 'webhook']);
});

it('sends a heartbeat line to each connected client on the timer', async () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-push-'));
  const path = join(dir, 'push.sock');
  const ingress = await startPushIngress({ socketPath: path, heartbeatMs: 40, onPing: () => undefined });
  close = ingress.close;
  const client = connect(path);
  const seen = await new Promise<string>((resolve) => {
    let data = '';
    client.on('data', (chunk) => {
      data += chunk.toString('utf8');
      if (data.includes('\n')) resolve(data.split('\n')[0]);
    });
  });
  client.destroy();
  expect(JSON.parse(seen)).toEqual({ type: 'heartbeat' });
});
