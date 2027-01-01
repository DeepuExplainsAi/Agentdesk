import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 01 row 1 (AUD-01-054): the startup integrity check starts from the desktop launch path.
// Chain: desktop worker loads server.mjs, which is bundled from server/index.ts; boot awaits the verified open.
// A source-level chain guard; the live desktop window is the blocked part and is not run here.
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');

it('the desktop worker loads the bundled server', () => {
  expect(read('desktop/worker.ts')).toContain("await import('./server.mjs')");
});

it('the desktop build bundles server/index.ts as the server entry', () => {
  expect(read('desktop/build.ts')).toContain("entryPoints: ['server/index.ts']");
});

it('server boot opens the store through the verified path before the core is built', () => {
  // AUD-03-073-B moved the open into a try block; the verified open still comes before the core is built.
  const source = read('server/index.ts');
  expect(source).toContain('await Store.open(dir)');
  expect(source.indexOf('await Store.open(dir)')).toBeLessThan(source.indexOf('new Core(openedStore)'));
});
