import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 00 row 89 (AUD-00-089): removing a provider asks for confirmation before provider.delete runs.
const dir = join(process.cwd(), 'src', 'locales');
const keys = ['providerRemoveTitle', 'providerRemoveBody', 'providerRemoveConfirm', 'providerRemoveCancel'];

it('every locale has the removal confirmation strings', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(12);
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const key of keys) expect(String(data[key] || ''), file + ':' + key).not.toBe('');
  }
});

it('the first Remove click only asks; provider.delete runs from the confirm button', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'Providers.tsx'), 'utf8');
  const ask = src.indexOf('onClick={() => setConfirmingRemove(true)}');
  const del = src.indexOf("mutate('provider.delete'");
  expect(ask).toBeGreaterThan(0);
  expect(del).toBeGreaterThan(ask);
  expect(src).toContain("tr('providerRemoveConfirm')");
  expect(src).toContain("tr('providerRemoveCancel')");
  // provider.delete must not be reachable from the first button.
  const firstButton = src.slice(ask - 200, ask);
  expect(firstButton).not.toContain('provider.delete');
});
