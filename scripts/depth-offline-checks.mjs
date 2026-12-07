import { stripTypeScriptTypes } from 'node:module';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Syntax only: this is not a substitute for the missing type checker, formatter or JSX build.
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? walk(dir + '/' + entry.name)
      : entry.name.endsWith('.ts')
        ? [dir + '/' + entry.name]
        : [],
  );
const failures = [];
let parsed = 0;
for (const file of ['server', 'shared', 'src', 'scripts', 'tests'].flatMap(walk)) {
  try {
    stripTypeScriptTypes(readFileSync(file, 'utf8'), { mode: 'transform' });
    parsed++;
  } catch {
    failures.push(file + ': syntax');
  }
}
const dictionary = 'scripts/forbidden-words.txt';
const rules = readFileSync(dictionary, 'utf8')
  .trim()
  .split(/\r?\n/)
  .map((value) => new RegExp(value, 'i'));
for (const file of execFileSync('git', ['ls-files', '-z'], { maxBuffer: 16 * 1024 * 1024 })
  .toString()
  .split('\0')) {
  if (!file || file === dictionary || !existsSync(file)) continue;
  const bytes = readFileSync(file);
  if (bytes.includes(0)) continue;
  if (rules.some((rule) => rule.test(file) || rule.test(bytes.toString('utf8'))))
    failures.push(file + ': naming');
}
console.log(
  JSON.stringify(
    {
      status: failures.length ? 'FAIL' : 'PASS',
      parsedTypeScriptFiles: parsed,
      failures,
      limitations: [
        'TypeScript syntax only; no type checking or JSX validation',
        'Naming scope is tracked files, including staged additions',
        'No build, browser, capture or layout acceptance inferred',
      ],
    },
    null,
    2,
  ),
);
process.exitCode = failures.length ? 1 : 0;
