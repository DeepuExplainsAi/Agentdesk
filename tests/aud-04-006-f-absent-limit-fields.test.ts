import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Spec file 04 section 6 (AUD-04-006-F), proof-absent slice: the spec sets bounds for routine failure reasons
// (500), run pagination (100), flow link references (50), agent waits (20, notes 500), tracked subtasks (50) and
// automation payloads (4,000). The shared contracts define none of these fields, so there is nothing to bound yet.
// This test proves the absence; the bound must be attached with the field.
const sources = ['shared/contracts.ts', 'shared/depth-contracts.ts', 'shared/types.ts']
  .map((p) => readFileSync(p, 'utf8'))
  .join('\n');

it('no contract defines a routine failure reason field', () => {
  expect(sources).not.toMatch(/failureReason|routineFailure/);
});

it('no contract defines agent waits or tracked subtasks', () => {
  expect(sources).not.toMatch(/agentWait|subtask/i);
});

it('no contract defines an automation payload or a flow link list', () => {
  expect(sources).not.toMatch(/automationPayload|flowLinks?\b/);
});
