// Spec file 00 row 656 (AUD-00-239-D): starts the handoff on a local socket inside the data folder and writes the socket path to
// an owner-only pointer file. The pointer is written only after the socket listens, and both are removed at close.
import { rmSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Store } from './db';
import type { Secrets } from './secrets';
import { pipeId, pipePath } from './local-pipe';
import { startSecretHandoffServer } from './secret-handoff';
import { handoffPolicy } from './secret-handoff-policy';

export const HANDOFF_POINTER_FILE = 'handoff-pipe.json';

export async function startHandoffPipe(options: {
  dataDir: string;
  extension: { device(token: string): unknown };
  store: Store;
  secrets: Secrets;
}) {
  const path = pipePath(options.dataDir, pipeId());
  const policy = handoffPolicy(options.extension, options.store, options.secrets);
  const handoff = await startSecretHandoffServer({ path, isPaired: policy.isPaired, lookup: policy.lookup });
  const pointer = join(options.dataDir, HANDOFF_POINTER_FILE);
  const tmp = `${pointer}.tmp`;
  writeFileSync(tmp, JSON.stringify({ path }), { mode: 0o600 });
  renameSync(tmp, pointer);
  return {
    path,
    close: async () => {
      await handoff.close();
      rmSync(path, { force: true });
      rmSync(pointer, { force: true });
    },
  };
}
