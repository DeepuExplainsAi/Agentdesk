import { format } from 'prettier';
import { readFileSync, readdirSync, lstatSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { MechanismStep } from '../../server/mechanism';
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');
export function mechanismSnapshot(db: DatabaseSync, dir: string) {
  const rows: Record<string, string> = {},
    files: Record<string, string> = {};
  for (const table of ['documents', 'messages', 'deliveries', 'audit_log', 'auth_users'])
    for (const row of db.prepare('SELECT * FROM ' + table).all()) {
      const key =
        table === 'documents' ? `${table}:${row.collection}:${row.id}` : `${table}:${row.id}`;
      rows[key] = hash(JSON.stringify(row));
    }
  const walk = (root: string) => {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const path = join(root, entry.name);
      if (
        entry.isSymbolicLink() ||
        /^(agentdesk\.db.*|mechanism\.jsonl|.*key.*|.*token.*|.*secret.*)$/i.test(entry.name)
      )
        continue;
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && lstatSync(path).size <= 8000000)
        files[relative(dir, path)] = hash(readFileSync(path));
    }
  };
  walk(dir);
  return { rows, files };
}
export function mechanismDiff(
  a: ReturnType<typeof mechanismSnapshot>,
  b: ReturnType<typeof mechanismSnapshot>,
) {
  const changed = (x: Record<string, string>, y: Record<string, string>) =>
    [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => x[k] !== y[k]);
  return { rows: changed(a.rows, b.rows), files: changed(a.files, b.files) };
}
export function mechanismSteps(dir: string): MechanismStep[] {
  const path = join(dir, 'mechanism.jsonl');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .flatMap((line) => {
      try {
        return [JSON.parse(line)];
      } catch {
        return [];
      }
    });
}
export async function renderMechanismReport(
  outcomes: any[],
  coverage: { complete: boolean; states: number } = { complete: true, states: 0 },
) {
  const clean = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ');
  const lines = outcomes.map((o) => {
    const details = [
      o.outcome,
      o.uiChanged ? 'UI diff' : '',
      ...(o.requests || []).map((r: string) => 'request ' + r),
      ...(o.evidence?.rows || []).map((r: string) => 'row ' + r),
      ...(o.evidence?.files || []).map((f: string) => 'file ' + f),
      ...(o.steps || []).map(
        (s: MechanismStep) => `${s.seq}:${s.stage}${s.status ? '(' + s.status + ')' : ''}`,
      ),
    ].filter(Boolean);
    return `| ${clean(o.screen + ' · ' + o.name)} | ${clean(details.join('; '))} | ${clean(o.testId || 'disabled:' + o.screen + ':' + o.key)} |`;
  });
  return format(
    '# Observed control mechanisms\n\n' +
      (coverage.complete
        ? 'Full registered crawl. '
        : 'PARTIAL targeted or interrupted crawl; final full registered coverage remains pending. ') +
      (coverage.states ? String(coverage.states) + ' registered states observed.\n\n' : '\n\n') +
      `Observed outcomes: ${outcomes.filter((o) => o.key !== 'state' && !String(o.outcome).startsWith('disabled:')).length} enabled, ${outcomes.filter((o) => String(o.outcome).startsWith('disabled:')).length} disabled, ${outcomes.filter((o) => o.errors?.length).length} failures; ${outcomes.filter((o) => o.key === 'state').length} unreachable states.\n\n` +
      'Generated from the real browser crawl against disposable authenticated servers. Rows/files are actual hash differences; values/credentials are never included. Ordered backend steps are content-free observations, not invented private implementation knowledge. UI diff includes accessible rendered state; native validation, chooser, download, notice and already-selected state are explicit outcomes. Read-only/selected controls need no database write. Any unexplained dead click fails the crawl.\n\n| Control | What it did inside | Test id |\n| --- | --- | --- |\n' +
      lines.join('\n') +
      '\n',
    { parser: 'markdown' },
  );
}
export async function writeMechanismReport(
  outcomes: any[],
  coverage: { complete: boolean; states: number },
  outputPath = 'docs/MECHANISM.md',
) {
  writeFileSync(outputPath, await renderMechanismReport(outcomes, coverage));
}
