import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { commandSchemas } from '../shared/contracts';

// Spec file 04, section 14: server-wide shared About-Me and Rules instructions are up to 8,000 characters.
const schema = (commandSchemas as any)['settings.update'];

it('accepts shared instructions at 8,000 characters and refuses 8,001', () => {
  expect(schema.safeParse({ sharedInstructions: 'a'.repeat(8000) }).success).toBe(true);
  expect(schema.safeParse({ sharedInstructions: 'a'.repeat(8001) }).success).toBe(false);
});

it('the preferences textarea limits shared instructions to 8,000 characters', () => {
  const src = readFileSync('src/components/LocalPreferences.tsx', 'utf8');
  const shared = src.slice(src.indexOf('value={shared()}') - 200, src.indexOf('value={shared()}'));
  expect(shared).toContain('maxlength="8000"');
});
