import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Review finding 7 (guard only): the saved Vault form disables its fields through one fieldset, so a
// focus cycle after save skips them. The live focus check (scripts/r19-21/batch25-r7-vault-focus-check.mts)
// needs a browser and is blocked here; this test keeps the guard in place.
const source = readFileSync('src/components/Knowledge.tsx', 'utf8').replace(/\r\n/g, '\n');

it('keeps the fieldset that is disabled while saving or after the item is applied', () => {
  expect(source).toContain('<fieldset class="provider-form-fields" disabled={saving() || applied()}>');
});

it('shows the applied state the guard depends on', () => {
  expect(source).toContain('<Show when={applied()}>');
});
