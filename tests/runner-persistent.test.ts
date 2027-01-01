import { it, expect, afterEach } from 'vitest';
import { join } from 'node:path';
import { runJsonLines, stopPersistentProviders } from '../server/runner';

const fixture = join(process.cwd(), 'tests/fixtures/persistent-provider.mjs');
const def = {
  id: 'persistent-fixture',
  name: 'Persistent fixture',
  command: process.execPath,
  args: [fixture],
  models: [],
  enabled: true,
  versionArgs: [],
  modelsArgs: [],
  persistent: true,
};
afterEach(() => stopPersistentProviders());

async function turn(input: unknown) {
  const deltas: string[] = [];
  await runJsonLines(
    def,
    input,
    (e) => e.type === 'delta' && deltas.push(e.text),
    new AbortController().signal,
    {},
    10000,
  );
  return deltas.join('');
}

// Skipped on Windows: persistent children are process-group based, which this suite does not cover there.
const posix = process.platform !== 'win32';
it.skipIf(!posix)(
  'a persistent definition runs two turns in one process (the same pid answers both) (POSIX only)',
  async () => {
    const first = await turn({ prompt: 'one' });
    const second = await turn({ prompt: 'two' });
    expect(first).toMatch(/^\d+$/);
    expect(second).toBe(first);
  },
);

it.skipIf(!posix)(
  'a persistent definition restarts after a crash and the next turn answers from a new process (POSIX only)',
  async () => {
    const before = await turn({ prompt: 'warm' });
    await expect(turn({ crash: true })).rejects.toThrow('Provider exited during the turn');
    const deadline = Date.now() + 8000;
    let after = '';
    while (Date.now() < deadline) {
      try {
        after = await turn({ prompt: 'again' });
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 100));
      }
    }
    expect(after).toMatch(/^\d+$/);
    expect(after).not.toBe(before);
  },
);
