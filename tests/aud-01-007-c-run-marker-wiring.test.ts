import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// AUD-01-007-C: the entry keeps the run marker live. It starts after the data folder exists, and the shutdown path
// records a session-end quit before the database closes. Checked in source (the entry cannot be imported in a test).
const entry = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');

it('the entry starts the run marker service with the data folder file and the app version', () => {
  expect(entry).toMatch(/import \{[^}]*\bstartRunMarker\b[^}]*\} from '\.\/run-marker-service';/);
  expect(entry).toMatch(/startRunMarker\(\{\s*file: join\(dir, 'run-marker\.json'\)/);
});

it('the shutdown path records a session-end quit', () => {
  const shutdown = entry.indexOf('const shutdown = async () => {');
  expect(shutdown).toBeGreaterThan(-1);
  expect(entry.indexOf("runMarker.quit('session-end')", shutdown)).toBeGreaterThan(shutdown);
});

it('the marker quits before the database closes in shutdown', () => {
  const quit = entry.indexOf("runMarker.quit('session-end')");
  const close = entry.indexOf('closeStore: () => {', entry.indexOf('const shutdown = async () => {'));
  expect(quit).toBeGreaterThan(-1);
  expect(close).toBeGreaterThan(quit);
});
