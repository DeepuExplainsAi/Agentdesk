import { it, expect } from 'vitest';
import { commandSchemas } from '../shared/contracts';

// Spec file 04, section 14 (Agent Configuration Caps): agent name up to 80 characters; agent job title up
// to 120 characters; model identifier up to 160 characters; agent instructions up to 32,000 characters.
const create = commandSchemas['agent.create'];
const base = { name: 'Lead' };

it('accepts a job title of exactly 120 characters and rejects 121', () => {
  expect(create.safeParse({ ...base, title: 'x'.repeat(120) }).success).toBe(true);
  expect(create.safeParse({ ...base, title: 'x'.repeat(121) }).success).toBe(false);
});

it('accepts a model identifier of exactly 160 characters and rejects 161', () => {
  expect(create.safeParse({ ...base, model: 'm'.repeat(160) }).success).toBe(true);
  expect(create.safeParse({ ...base, model: 'm'.repeat(161) }).success).toBe(false);
});

it('keeps the name and instruction caps the spec already sets', () => {
  expect(create.safeParse({ name: 'n'.repeat(80) }).success).toBe(true);
  expect(create.safeParse({ name: 'n'.repeat(81) }).success).toBe(false);
  expect(create.safeParse({ ...base, instructions: 'i'.repeat(32000) }).success).toBe(true);
  expect(create.safeParse({ ...base, instructions: 'i'.repeat(32001) }).success).toBe(false);
});
