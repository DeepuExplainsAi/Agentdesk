import { it, expect, afterAll } from 'vitest';
import { connect } from 'node:net';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startLocalPipe, pipePath, pipeId, type LocalPipe } from '../server/local-pipe';

// Spec file 01 row 14 and section 6: local named-pipe / Unix domain socket server. Random hex pipe ids, owner-only
// (0600) socket, single owner per path, stale socket reclaimed, and the OS path length cap (104 chars on macOS,
// 108 on Linux) enforced.
const dir = mkdtempSync(join(tmpdir(), 'ad-pipe-'));
const open: LocalPipe[] = [];
afterAll(async () => {
  for (const p of open) await p.close();
  rmSync(dir, { recursive: true, force: true });
});

function ask(path: string, request: object): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(path);
    let data = '';
    socket.on('connect', () => socket.write(JSON.stringify(request) + '\n'));
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
      if (data.includes('\n')) {
        socket.end();
        resolve(data.trim());
      }
    });
    socket.on('error', reject);
  });
}

it('gives random 32-character hex pipe ids that differ between calls', () => {
  const a = pipeId();
  expect(a).toMatch(/^[0-9a-f]{32}$/);
  expect(pipeId()).not.toBe(a);
});

it('refuses a socket path longer than the 104-character macOS cap and the 108-character Linux cap', () => {
  const long = join(dir, 'x'.repeat(120));
  expect(() => pipePath(long, 'abc')).toThrow(/too long/);
});

it('answers a JSON line request from a connected client', async () => {
  const path = pipePath(dir, pipeId());
  const pipe = await startLocalPipe({ path, handle: (req: any) => ({ ok: true, echo: req.op }) });
  open.push(pipe);
  const reply = JSON.parse(await ask(path, { op: 'ping' }));
  expect(reply).toEqual({ ok: true, echo: 'ping' });
});

it('creates the socket with owner-only mode 0600', async () => {
  const path = pipePath(dir, pipeId());
  const pipe = await startLocalPipe({ path, handle: () => ({}) });
  open.push(pipe);
  expect(statSync(path).mode & 0o777).toBe(0o600);
});

it('refuses a second owner while the first is live', async () => {
  const path = pipePath(dir, pipeId());
  const pipe = await startLocalPipe({ path, handle: () => ({}) });
  open.push(pipe);
  await expect(startLocalPipe({ path, handle: () => ({}) })).rejects.toThrow(/already owned/);
});

it('reclaims a stale path that no process is listening on', async () => {
  const path = pipePath(dir, pipeId());
  writeFileSync(path, '');
  const pipe = await startLocalPipe({ path, handle: () => ({ ok: true }) });
  open.push(pipe);
  expect(JSON.parse(await ask(path, { op: 'x' }))).toEqual({ ok: true });
});
