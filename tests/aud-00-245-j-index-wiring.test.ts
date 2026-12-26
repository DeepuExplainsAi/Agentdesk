import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Spec file 00 row 245 (AUD-00-245), slice J: the app entry attaches the phone link to its HTTP server and closes the socket
// in the messaging teardown step (priority 85, file 01 section 8.9). Source-text proof: the entry cannot be imported in a test.
const entry = readFileSync(new URL('../server/index.ts', import.meta.url), 'utf8');

it('the entry attaches the phone link to the HTTP server after it listens', () => {
  const listen = entry.indexOf('const server = app.listen(');
  const attach = entry.indexOf('const phoneLink = attachPhoneLink(server, core, secrets);');
  expect(listen).toBeGreaterThan(-1);
  expect(attach).toBeGreaterThan(listen);
});

it('the messaging teardown step closes the phone socket before the messaging service', () => {
  expect(entry).toMatch(/messagingClose: async \(\) => \{\s*await phoneLink\.close\(\);\s*messaging\.close\(\);\s*\}/);
});
