/** Disposable regression gate: the detached grandchild must be gone after handoff. */
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { runJsonLines, type Definition } from '../server/runner';

const dir = mkdtempSync(join(tmpdir(), 'agentdesk-tree-gate-'));
const pidFile = join(dir, 'grandchild.pid');
let pid = 0;
try {
  const fixture: Definition = {
    id: 'fixture',
    name: 'fixture',
    command: process.execPath,
    args: [resolve('tests/fixtures/runner-leaked-pipe.mjs'), pidFile],
    models: ['fixture'],
    enabled: true,
    versionArgs: [],
    modelsArgs: [],
  };
  // The runner records a named limitation when it cannot stop the leftover; the liveness check still decides.
  await runJsonLines(fixture, {}, () => {}, new AbortController().signal, {}, 3000).catch(
    (error: Error) => console.log('Runner limitation:', error.message),
  );
  pid = Number(readFileSync(pidFile, 'utf8'));
  if (!Number.isSafeInteger(pid) || pid <= 0) throw new Error('Invalid fixture process ID');
  let alive = false;
  try {
    process.kill(pid, 0);
    alive = true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ESRCH') throw error;
  }
  if (alive) throw new Error('Detached grandchild remains alive after handoff');
  console.log('PASS: detached grandchild is gone after handoff');
} finally {
  if (!pid && existsSync(pidFile)) pid = Number(readFileSync(pidFile, 'utf8'));
  if (Number.isSafeInteger(pid) && pid > 0) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch {
      // The fixture may already have exited.
    }
  }
  rmSync(dir, { recursive: true, force: true });
}
