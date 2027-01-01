import { it, expect, afterEach } from 'vitest';
import { join } from 'node:path';
import { runJsonLines, stopPersistentProviders } from '../server/runner';

// A persistent CLI worker's own error text is private: the turn must fail with the neutral public
// message, as the base runner does, and the text must not reach the thrown error.
const fixture = join(process.cwd(), 'tests/fixtures/persistent-provider.mjs');
const def = {
  id: 'persistent-error-text',
  name: 'Persistent error text',
  command: process.execPath,
  args: [fixture],
  models: [],
  enabled: true,
  versionArgs: [],
  modelsArgs: [],
  persistent: true,
};
afterEach(() => stopPersistentProviders());

const posix = process.platform !== 'win32';
it.skipIf(!posix)(
  'a persistent provider error event fails the turn with the neutral message, not its own text (POSIX only)',
  async () => {
    const leak = 'token sk-LEAK-123 at 10.9.8.7';
    const failure = await runJsonLines(
      def,
      { emitError: leak },
      () => {},
      new AbortController().signal,
      {},
      10000,
    ).then(
      () => null,
      (error: Error) => error,
    );
    expect(failure).toBeInstanceOf(Error);
    expect(failure!.message).toBe('Runner reported an error');
    expect(failure!.message).not.toContain('sk-LEAK');
    expect(failure!.message).not.toContain('10.9.8.7');
  },
);
