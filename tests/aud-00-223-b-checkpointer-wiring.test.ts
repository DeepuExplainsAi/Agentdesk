import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 00, row 223: the checkpointer runs for the app database and stops at shutdown before the store
// closes. The server boots on import, so this is a source-level guard; a live boot is not run here.
const source = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');
it('starts the WAL checkpointer for the app database every 60 seconds', () => {
  expect(source).toContain("startWalCheckpointer(join(dir, 'agentdesk.db'), 60000)");
});
it('stops the checkpointer in shutdown before the store closes', () => {
  const stop = source.indexOf('stopWalCheckpoints();');
  const close = source.indexOf('core.store.close();');
  expect(stop).toBeGreaterThan(-1);
  expect(close).toBeGreaterThan(stop);
});
