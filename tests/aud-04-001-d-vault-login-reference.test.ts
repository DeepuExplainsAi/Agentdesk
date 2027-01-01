import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';

// Spec file 04 section 12 (AUD-04-001-D): Vault login references are at most 520 characters.
// The login reference is the website a vault login entry points at (vault.save website).
const schema = (commandSchemas as any)['vault.save'];
const login = (website: string) => ({ name: 'Bank', kind: 'login', website });

it('a vault login reference accepts up to 520 characters', () => {
  expect(schema.safeParse(login('a'.repeat(520))).success).toBe(true);
});

it('a vault login reference refuses more than 520 characters', () => {
  expect(schema.safeParse(login('a'.repeat(521))).success).toBe(false);
});
