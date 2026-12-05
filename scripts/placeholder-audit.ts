import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const pattern = 'coming[ -]soon';
function count(revision: string, paths: string[]) {
  let output = '';
  try {
    output = execFileSync(
      'git',
      ['grep', '-I', '-i', '-E', '-n', '-e', pattern, revision, '--', ...paths, ':!docs/reference'],
      { maxBuffer: 32 * 1024 * 1024 },
    ).toString();
  } catch (error: any) {
    if (error.status !== 1) throw error;
  }
  let lines = 0,
    occurrences = 0;
  const files: Record<string, number> = {};
  for (const line of output.split('\n').filter(Boolean)) {
    const match = /^[^:]+:(.*?):\d+:(.*)$/.exec(line);
    if (!match) throw Error('Unexpected tracked-text match format');
    const amount = (match[2].match(new RegExp(pattern, 'gi')) || []).length;
    files[match[1]] = (files[match[1]] || 0) + amount;
    occurrences += amount;
    lines++;
  }
  return { lines, occurrences, files };
}
const before = process.argv.find((arg) => arg.startsWith('--before='))?.slice(9) || 'a8c62c2';
const after = process.argv.find((arg) => arg.startsWith('--after='))?.slice(8) || 'HEAD';
const result = {
  pattern,
  before,
  after,
  note: 'Counts include every catalog. Full tracked-text scope excludes immutable reference inputs and binary files only. Generated evidence and historical reports are included in the full scope. Translation and duplicated registry/report entries change lexical totals without proving implementation completion.',
  source: { before: count(before, ['src']), after: count(after, ['src']) },
  allTrackedText: { before: count(before, ['.']), after: count(after, ['.']) },
};
const output = process.argv.find((arg) => arg.startsWith('--output='))?.slice(9);
if (output) writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result, null, 2));
