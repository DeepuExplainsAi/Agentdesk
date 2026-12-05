import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
/** Always a disposable, ignored workspace. No user workspace or credential is read. */
export async function auditServer(profile: string, fixtureEnv: NodeJS.ProcessEnv = {}) {
  const reservation = createServer();
  await new Promise<void>((r) => reservation.listen(0, '127.0.0.1', r));
  const port = (reservation.address() as { port: number }).port;
  await new Promise<void>((r) => reservation.close(() => r()));
  const dir = resolve('.agentdesk', `layout-${profile}-${process.pid}-${randomUUID()}`);
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...fixtureEnv,
    AGENTDESK_ENV_FILE: 'none',
    AGENTDESK_ADAPTERS_DISABLE_DETECTION: '1',
    AGENTDESK_DATA_DIR: dir,
    PORT: String(port),
  };
  delete env.OPENROUTER_API_KEY;
  const child = spawn(
    process.execPath,
    [
      'node_modules/tsx/dist/cli.mjs',
      fixtureEnv.AGENTDESK_AUDIT_LOGIN_ORIGIN
        ? 'tests/fixtures/browser-audit-entry.ts'
        : 'server/index.ts',
      '--production',
    ],
    { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const close = () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
    try {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
          windowsHide: true,
          timeout: 10000,
        });
        return;
      }
      process.kill(-child.pid, 'SIGTERM');
    } catch {}
  };
  try {
    await new Promise<void>((yes, no) => {
      const timer = setTimeout(() => {
        close();
        no(new Error('Audit server startup timed out'));
      }, 15000);
      child.stdout.on('data', (data) => {
        if (String(data).includes('API ready') || String(data).includes('"event":"ready"')) {
          clearTimeout(timer);
          yes();
        }
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        no(new Error('Audit server exited ' + code));
      });
    });
    return { base: `http://127.0.0.1:${port}`, close, dir };
  } catch (error) {
    close();
    throw error;
  }
}
