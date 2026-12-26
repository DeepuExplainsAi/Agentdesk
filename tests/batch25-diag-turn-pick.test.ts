import { it, expect } from 'vitest';
import { pickTurn } from '../src/turn-pick';

// Batch 25 D1: the diagnostics action may select an older turn than the newest one. The pick must say so,
// so the panel can name the turn it shows.
const newestNoSteps = { id: 'd3', createdAt: 300, workSteps: [], agentId: 'a1' };
const older = { id: 'd2', createdAt: 200, workSteps: [{ tool: 'read' }], agentId: 'a1' };
const oldest = { id: 'd1', createdAt: 100, workSteps: [{ tool: 'write' }], agentId: 'a1' };

it('a later turn with no steps selects the older turn with steps, and says it is not the newest', () => {
  const pick = pickTurn([oldest, newestNoSteps, older]);
  expect(pick?.delivery.id).toBe('d2');
  expect(pick?.newest).toBe(false);
});

it('when the newest turn has steps, it is selected and marked as the newest', () => {
  const pick = pickTurn([oldest, { ...older, id: 'd4', createdAt: 400 }]);
  expect(pick?.delivery.id).toBe('d4');
  expect(pick?.newest).toBe(true);
});

it('with no turn steps at all, the newest turn is selected and marked as the newest', () => {
  const pick = pickTurn([newestNoSteps, { ...newestNoSteps, id: 'd0', createdAt: 10 }]);
  expect(pick?.delivery.id).toBe('d3');
  expect(pick?.newest).toBe(true);
});

it('no turns gives no pick', () => {
  expect(pickTurn([])).toBeUndefined();
});
