// Runs the runner containment tests and prints exactly one PASS or FAIL line.
// Exit 0 on PASS, 1 on FAIL. On POSIX a skipped containment test counts as FAIL: the
// grandchild test must actually run, because it proves the detached grandchild is gone after handoff.
// A test whose title names another platform (macOS, Windows) may skip on this host.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unexpectedSkips } from './containment-skip-rule.mjs';

const files = [
  'tests/runner-reparented-grandchild.test.ts',
  'tests/runner-same-group.test.ts',
  'tests/runner-expired-pgid.test.ts',
  'tests/runner-leftover-scan.test.ts',
  'tests/runner-platform-guard.test.ts',
];
const dir = mkdtempSync(join(tmpdir(), 'containment-'));
const outFile = join(dir, 'result.json');
// The entry comes from the locked vitest package's own bin field, run through the current Node binary,
// so it works where node_modules/.bin shims are not executable (Windows).
const vitestPkgDir = join('node_modules', 'vitest');
const vitestPkg = JSON.parse(readFileSync(join(vitestPkgDir, 'package.json'), 'utf8'));
const vitestBin = typeof vitestPkg.bin === 'string' ? vitestPkg.bin : vitestPkg.bin?.vitest;
if (!vitestBin || !existsSync(join(vitestPkgDir, vitestBin)))
  throw new Error('vitest package bin entry not found');
const run = spawnSync(
  process.execPath,
  [join(vitestPkgDir, vitestBin), 'run', ...files, '--reporter=json', `--outputFile=${outFile}`],
  { encoding: 'utf8', timeout: 600000 },
);
let report = null;
try {
  report = JSON.parse(readFileSync(outFile, 'utf8'));
} catch {}
rmSync(dir, { recursive: true, force: true });

const posix = process.platform !== 'win32';
const host = process.platform;
const passed = report?.numPassedTests ?? 0;
const failed = report?.numFailedTests ?? 0;
const skippedTitles = (report?.testResults ?? [])
  .flatMap((f) => f.assertionResults ?? [])
  .filter((a) => a.status === 'pending' || a.status === 'skipped' || a.status === 'todo')
  .map((a) => a.title);
const unexpected = unexpectedSkips(skippedTitles, host);
const ran = (report?.testResults ?? []).map((f) => f.name);
const missing = files.filter((f) => !ran.some((name) => name.endsWith(f)));
const ok =
  run.status === 0 &&
  report &&
  failed === 0 &&
  passed > 0 &&
  unexpected.length === 0 &&
  missing.length === 0;
const reason = !report
  ? 'no test report'
  : missing.length
    ? `missing containment file(s): ${missing.join(', ')}`
    : `${passed} passed, ${failed} failed, ${skippedTitles.length} skipped` +
      (unexpected.length
        ? ` (not platform-bound: ${unexpected.join('; ')})`
        : ' (skips are for other platforms)');
console.log(
  ok
    ? `PASS runner containment: ${reason} (${files.length} files)`
    : `FAIL runner containment: ${reason}, exit ${run.status}`,
);
process.exit(ok ? 0 : 1);
