import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Review finding 8: a polite status region stays mounted for pending questions, is fed by the snapshot
// with the agent name and the pending count, and does not move focus. This is a source-level guard:
// the Node test setup has no component renderer, and the live behaviour is covered by the e2e suite.
const source = readFileSync('src/components/PendingQuestionTabs.tsx', 'utf8').replace(/\r\n/g, '\n');

it('keeps a polite, atomic status region outside the conditional block', () => {
  const region = source.indexOf('role="status" aria-live="polite" aria-atomic="true"');
  const conditional = source.indexOf('<Show when={agents().length}>');
  expect(region).toBeGreaterThan(-1);
  expect(conditional).toBeGreaterThan(region);
});

it('feeds the region from the snapshot with the agent name and the pending count', () => {
  expect(source).toContain('snapshot()?.questions');
  expect(source).toContain('${agent.name}: ${t(\'r16Questions\')} ${questions().filter((q) => q.agentId === agent.id).length}');
});

it('never moves focus', () => {
  expect(source).not.toMatch(/\.focus\(/);
});
