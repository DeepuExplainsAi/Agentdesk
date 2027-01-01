import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 00 (AUD-00-090): a dedicated API key configuration modal for headless runtimes. The key pool
// form (provider.accounts) opens from a button in a modal and closes after a successful save.
const dir = join(process.cwd(), 'src', 'locales');
const keys = ['keyEntryOpen', 'keyEntryTitle', 'keyEntryHint'];

it('every locale has the key entry strings', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(12);
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const key of keys) expect(String(data[key] || ''), file + ':' + key).not.toBe('');
  }
});

it('the key pool form lives in a modal and closes after a successful save', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'Depth.tsx'), 'utf8');
  const open = src.indexOf("tr('keyEntryOpen')");
  const modal = src.indexOf("<Modal title={tr('keyEntryTitle')}");
  const accounts = src.indexOf("run('provider.accounts'");
  expect(open).toBeGreaterThan(0);
  expect(modal).toBeGreaterThan(open);
  expect(accounts).toBeGreaterThan(modal);
  expect(src).toContain('setKeysOpen(false);');
  expect(src).toContain('autocomplete="off"');
});
