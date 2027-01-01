import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Spec file 00 row 656 (AUD-00-239), slice E: the app entry starts the handoff pipe with its extension service and secret store,
// and closes it with the HTTP server step. Source-text proof: the entry cannot be imported in a test.
const entry = readFileSync(new URL('../server/index.ts', import.meta.url), 'utf8');

it('the entry starts the handoff pipe after the HTTP server listens (the start call is guarded, so boot continues if it fails)', () => {
  const listen = entry.indexOf('const server = app.listen(');
  const start = entry.indexOf('const handoffPipe = await startHandoffPipe({ dataDir: dir, extension, store: core.store, secrets })');
  expect(listen).toBeGreaterThan(-1);
  expect(start).toBeGreaterThan(listen);
});

it('the HTTP server teardown step closes the handoff pipe as well', () => {
  expect(entry).toMatch(/serverClose: async \(\) => \{\s*server\.close\(\);\s*server\.closeAllConnections\(\);\s*await handoffPipe\.close\(\);\s*\}/);
});
