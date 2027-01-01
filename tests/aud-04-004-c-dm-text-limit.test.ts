// AUD-04-004-C: a direct message takes up to 20,000 characters (the spec's DM limit, DM_TEXT_CHARS). The ledger
// refused anything over 12,000, which was below the spec.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Store } from '../server/db';
import { TeamLedger } from '../server/team-depth';
import { DM_TEXT_CHARS } from '../server/prompt-limits';

let dir: string, store: Store, ledger: TeamLedger;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-dm-limit-'));
  store = new Store(dir);
  ledger = new TeamLedger(store as any, () => [
    { id: 'member-a', name: 'A' },
    { id: 'member-b', name: 'B' },
  ]);
});

afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

it('the DM limit matches the spec value', () => {
  expect(DM_TEXT_CHARS).toBe(20_000);
});

it('a direct message of 20,000 characters is accepted', () => {
  expect(() => ledger.send('member-a', 'member-b', 'x'.repeat(DM_TEXT_CHARS), 'client-1')).not.toThrow();
});

it('a direct message of 20,001 characters is refused', () => {
  expect(() => ledger.send('member-a', 'member-b', 'x'.repeat(DM_TEXT_CHARS + 1), 'client-2')).toThrow(
    'Bounded message required',
  );
});
