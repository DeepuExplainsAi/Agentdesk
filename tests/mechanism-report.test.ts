import { it, expect } from 'vitest';
import { renderMechanismReport } from '../scripts/audit/mechanism';
it('reports interrupted coverage as partial and exposes observed failures rather than claiming acceptance', async () => {
  const outcomes = [
    {
      screen: 'fixture',
      name: 'Edit',
      key: 'edit',
      outcome: 'failed',
      errors: ['detached control'],
      testId: 'click:fixture:edit',
    },
    {
      screen: 'fixture',
      name: 'Purchase',
      key: 'purchase',
      outcome: 'disabled: No billing service connected',
      errors: [],
    },
  ];
  const partial = await renderMechanismReport(outcomes, { complete: false, states: 1 });
  expect(partial).toContain('PARTIAL targeted or interrupted crawl');
  expect(partial).toContain('1 registered states observed');
  expect(partial).toContain('1 enabled, 1 disabled, 1 failures');
  expect(partial).not.toContain('Full registered crawl.');
  const full = await renderMechanismReport(
    [{ ...outcomes[0], outcome: 'rendered-change', errors: [] }],
    { complete: true, states: 1 },
  );
  expect(full).toContain('Full registered crawl.');
  expect(full).toContain('1 enabled, 0 disabled, 0 failures');
  const unreachable = await renderMechanismReport(
    [
      ...outcomes,
      {
        screen: 'missing',
        name: 'missing',
        key: 'state',
        outcome: 'unreachable-state',
        errors: ['not ready'],
      },
    ],
    { complete: false, states: 1 },
  );
  expect(unreachable).toContain('1 enabled, 1 disabled, 2 failures; 1 unreachable states');
});
