import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { commandSchemas } from '../shared/contracts';

// Spec file 04 section 6 (AUD-04-006-D): cron expressions up to 255 characters, in the routine command and in the agent
// tool that creates a recurring task. Both consumers use the same bound.
const base = { name: 'Cron check', agentId: 'a1', prompt: 'p', kind: 'cron', time: '09:00', timezone: 'UTC', startAt: 1 };
const schema = (commandSchemas as any)['routine.save'];

it('the routine command accepts a 255-character cron expression and refuses 256', () => {
  expect(schema.safeParse({ ...base, cron: '*'.repeat(255) }).success).toBe(true);
  expect(schema.safeParse({ ...base, cron: '*'.repeat(256) }).success).toBe(false);
});

it('the agent tool that creates a recurring task uses the same 255-character bound', () => {
  const source = readFileSync(new URL('../server/agent-tools.ts', import.meta.url), 'utf8');
  expect(source).toContain('cron: z.string().min(1).max(255),');
  expect(source).not.toContain('cron: z.string().min(1).max(200),');
});
