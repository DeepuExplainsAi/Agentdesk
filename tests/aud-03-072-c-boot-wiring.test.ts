import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// AUD-03-072-C: the entry counts each start before the database opens, logs when crash-loop recovery is needed,
// and marks the boot running once the server is listening. Checked in source (the entry cannot be imported in a test).
const source = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');

it('the entry imports the boot accounting functions', () => {
  expect(source).toMatch(/import \{[^}]*\bbootAttempt\b[^}]*\} from '\.\/start-attempts';/);
  expect(source).toMatch(/import \{[^}]*\bbootReachedRunning\b[^}]*\} from '\.\/start-attempts';/);
});

it('a start is counted before the store opens', () => {
  const count = source.indexOf('await bootAttempt(');
  const open = source.indexOf('await Store.open(dir)'); // the open moved into the try block in AUD-03-073-B
  expect(count).toBeGreaterThan(-1);
  expect(count).toBeLessThan(open);
});

it('the boot is marked running inside the listen callback', () => {
  const listen = source.indexOf('const server = app.listen(');
  const running = source.indexOf('bootReachedRunning(', listen);
  expect(listen).toBeGreaterThan(-1);
  expect(running).toBeGreaterThan(listen);
});
