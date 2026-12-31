import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// AUD-03-096-E: the browser host exposes its open tabs list as a read-only command, owner only. The projection is
// openTabsList (AUD-03-096-B and -D). The command is wired in the contract, the browser handler, the owner-only
// gate, and the read-only list that does not mark the state changed. Checked in source, as the other wiring tests.
const read = (p: string) => readFileSync(join(process.cwd(), p), 'utf8');

it('the contract defines browser.openTabs with no input', () => {
  expect(read('shared/contracts.ts')).toContain("'browser.openTabs': z.object({}),");
});

it('the browser host registers the handler and projects the open tabs', () => {
  const source = read('server/browser.ts');
  expect(source).toContain("core.handlers.set('browser.openTabs'");
  expect(source).toMatch(/import \{[^}]*\bopenTabsList\b[^}]*\} from '\.\/browser-open-tabs';/);
});

it('the command is owner only and does not mark the state changed', () => {
  expect(read('server/auth.ts')).toMatch(/'browser\.loginRequests',\s*\n\s*'browser\.openTabs'/);
  const core = read('server/core.ts');
  const block = core.slice(core.indexOf("'browser.view',\n          'agent.sideQuestions'"), core.indexOf('].includes(command)'));
  expect(block).toContain("'browser.openTabs'");
});
