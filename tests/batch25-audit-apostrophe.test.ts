import { it, expect, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unzipSync, strFromU8 } from 'fflate';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { recordAudit } from '../server/audit';
import { buildDiagnostics } from '../server/diagnostics';

// Batch 25 A1: a credential after an apostrophe inside a URL value must not survive in the stored audit
// row or in the exported diagnostics zip. Both halves of the secret are checked, so a partial scrub fails.
const HALF_A = 'SECRET-HALF-A-7f3a';
const HALF_B = 'SECRET-HALF-B-9c21';
const URL_WITH_QUOTE = `https://api.example.test/v1/items?token=${HALF_A}'${HALF_B}&page=2`;

let dir = '';
let core: Core | undefined;
afterEach(() => {
  core?.store.close();
  core = undefined;
  if (dir) rmSync(dir, { recursive: true, force: true });
});

it('removes a credential that follows an apostrophe in a URL from the audit row and the export', () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-audit-apos-'));
  core = new Core(new Store(dir));
  recordAudit(core.store.db, {
    actor: 'owner',
    surface: 'test',
    action: 'test.url',
    decision: 'allowed',
    outcome: `opened ${URL_WITH_QUOTE} for review`,
    args: { url: URL_WITH_QUOTE },
  });

  const rows = core.store.db
    .prepare('SELECT args, outcome FROM audit_log')
    .all()
    .map((r: any) => `${r.args}\n${r.outcome}`)
    .join('\n');
  expect(rows).not.toContain(HALF_A);
  expect(rows).not.toContain(HALF_B);

  const zip = unzipSync(buildDiagnostics(core));
  const exported = Object.values(zip)
    .map((bytes) => strFromU8(bytes))
    .join('\n');
  expect(exported).not.toContain(HALF_A);
  expect(exported).not.toContain(HALF_B);
});

// Review 6: a quoted URL placed right after another quoted URL must not be absorbed into the first one,
// so the second URL's userinfo and query secrets are still removed from the stored row and the export.
const USER_PW = 'SECRET-ADJ-PASS-44d0';
const QUERY_TOKEN = 'SECRET-ADJ-TOKEN-b813';
const ADJACENT = `see 'https://first.example.test/page'https://ops:${USER_PW}@second.example.test/y?token=${QUERY_TOKEN}' done`;

it('does not absorb an adjacent quoted URL, so its credentials leave the audit row and the export', () => {
  dir = mkdtempSync(join(tmpdir(), 'ad-audit-adj-'));
  core = new Core(new Store(dir));
  recordAudit(core.store.db, {
    actor: 'owner',
    surface: 'test',
    action: 'test.adjacent',
    decision: 'allowed',
    outcome: ADJACENT,
    args: { text: ADJACENT },
  });
  const rows = core.store.db
    .prepare('SELECT args, outcome FROM audit_log')
    .all()
    .map((r: any) => `${r.args}\n${r.outcome}`)
    .join('\n');
  expect(rows).not.toContain(USER_PW);
  expect(rows).not.toContain(QUERY_TOKEN);
  const zip = unzipSync(buildDiagnostics(core));
  const exported = Object.values(zip)
    .map((bytes) => strFromU8(bytes))
    .join('\n');
  expect(exported).not.toContain(USER_PW);
  expect(exported).not.toContain(QUERY_TOKEN);
});
