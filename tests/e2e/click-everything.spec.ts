import { test, expect } from '@playwright/test';
import { runClickAudit } from '../../scripts/click-audit';
test('every distinct enabled button/menu item in the registered states has an observable effect', async () => {
  test.setTimeout(3600000);
  const result = await runClickAudit();
  expect(result.distinctControls).toBeGreaterThanOrEqual(606);
  expect(result.outcomes.filter((o) => o.errors.length)).toEqual([]);
});
