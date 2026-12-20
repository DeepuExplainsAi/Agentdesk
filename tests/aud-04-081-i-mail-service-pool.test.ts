import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server, type Socket } from 'node:net';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { Depth } from '../server/depth';
import { MailService } from '../server/mail';
import { mailFixture } from './fixtures/mail-server';

// Spec file 04, row 185: the IMAP sync leases a pooled, already logged-in connection instead of opening one per run.
let core: Core, runtime: Runtime, secrets: Secrets, depth: Depth, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-mail-pool-'));
  core = new Core(new Store(dir));
  runtime = new Runtime(core);
  secrets = new Secrets(core.store);
  registerProviders(core, secrets, runtime, {});
  depth = new Depth(core, runtime);
  new MailService(core, secrets, depth);
  vi.stubEnv('AGENTDESK_ALLOW_LOCAL_MAIL', '1');
});
afterEach(async () => {
  depth.close();
  runtime.close();
  await Promise.all([runtime.settle(), depth.settle()]);
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
  vi.unstubAllEnvs();
});

const config = (imapPort: number, password = 'fixture-mail-password') => ({
  host: '127.0.0.1',
  imapPort,
  smtpPort: 1,
  user: 'owner@example.test',
  password,
  tls: false,
});

it('two syncs share one logged-in connection: one LOGIN, two LIST', async () => {
  const fixture = await mailFixture();
  try {
    await core.execute('mail.configure', config(fixture.imapPort));
    await core.execute('mail.sync');
    await core.execute('mail.sync');
    expect(fixture.log.filter((c) => c === 'LOGIN')).toHaveLength(1);
    expect(fixture.log.filter((c) => c === 'LIST')).toHaveLength(2);
  } finally {
    await fixture.close();
  }
});

it('saving the mail configuration drops pooled connections, so the next sync logs in again', async () => {
  const fixture = await mailFixture();
  try {
    await core.execute('mail.configure', config(fixture.imapPort));
    await core.execute('mail.sync');
    await core.execute('mail.configure', config(fixture.imapPort));
    await core.execute('mail.sync');
    expect(fixture.log.filter((c) => c === 'LOGIN')).toHaveLength(2);
  } finally {
    await fixture.close();
  }
});

it('a refused login does not freeze the next attempt, and the next attempt is not held as cooling down', async () => {
  let logins = 0;
  const sockets = new Set<Socket>();
  const server: Server = createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.setEncoding('utf8');
    socket.write('* OK refuse-all ready\r\n');
    let buffer = '';
    socket.on('data', (chunk) => {
      buffer += chunk;
      let n;
      while ((n = buffer.indexOf('\r\n')) >= 0) {
        const line = buffer.slice(0, n);
        buffer = buffer.slice(n + 2);
        const tag = line.slice(0, line.indexOf(' '));
        if (line.includes(' LOGIN ')) {
          logins++;
          socket.write(tag + ' NO bad credentials\r\n');
        } else socket.write(tag + ' BAD\r\n');
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as any).port;
  try {
    await core.execute('mail.configure', config(port, 'wrong'));
    await expect(core.execute('mail.sync')).rejects.toThrow('Mail server refused operation');
    await expect(core.execute('mail.sync')).rejects.toThrow('Mail server refused operation');
    expect(logins).toBe(2);
  } finally {
    for (const s of sockets) s.destroy();
    await new Promise<void>((r) => server.close(() => r()));
  }
});
