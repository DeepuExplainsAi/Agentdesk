/** One-time recovery of significant JSX whitespace from the pre-extraction revision. */
import ts from 'typescript';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? walk(dir + '/' + e.name)
      : e.name.endsWith('.tsx')
        ? [dir + '/' + e.name]
        : [],
  );
const cats = Object.fromEntries(
  ['en', 'hi', 'es', 'de'].map((lang) => [
    lang,
    JSON.parse(readFileSync(`src/locales/${lang}.json`, 'utf8')),
  ]),
);
const key = (s: string) => 'm' + createHash('sha256').update(s).digest('hex').slice(0, 12);
function jsxValue(text: string) {
  const lines = text.split(/\r\n|\n|\r/);
  let last = 0;
  for (let i = 0; i < lines.length; i++) if (/[^ \t]/.test(lines[i])) last = i;
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].replace(/\t/g, ' ');
    if (i !== 0) line = line.replace(/^ +/, '');
    if (i !== lines.length - 1) line = line.replace(/ +$/, '');
    if (line) {
      out += line;
      if (i !== last) out += ' ';
    }
  }
  return out;
}
let count = 0;
for (const file of walk('src')) {
  let original: string;
  try {
    original = execFileSync('git', ['show', `0010209:${file}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    continue;
  }
  const old = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX),
    mapping = new Map<string, string[]>();
  const scan = (n: ts.Node) => {
    if (ts.isJsxText(n)) {
      const normalized = n.text
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .join(' ');
      if (normalized && /[a-zA-Z]/.test(normalized)) {
        const k = key(normalized);
        mapping.set(k, [...(mapping.get(k) || []), jsxValue(n.text)]);
      }
    }
    ts.forEachChild(n, scan);
  };
  scan(old);
  let source = readFileSync(file, 'utf8');
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX),
    edits: { a: number; b: number; s: string }[] = [],
    seen = new Map<string, number>();
  const visit = (n: ts.Node) => {
    if (
      ts.isCallExpression(n) &&
      n.expression.getText(ast) === 'tr' &&
      n.arguments.length === 1 &&
      ts.isStringLiteral(n.arguments[0]) &&
      ts.isJsxExpression(n.parent) &&
      !ts.isJsxAttribute(n.parent.parent)
    ) {
      const k = n.arguments[0].text,
        i = seen.get(k) || 0;
      seen.set(k, i + 1);
      const value = mapping.get(k)?.[i];
      if (value && value !== cats.en[k]) {
        const id = key(value);
        for (const lang of ['en', 'hi', 'es', 'de'])
          cats[lang][id] =
            lang === 'en'
              ? value
              : /^\s*/.exec(value)![0] +
                String(cats[lang][k] || value).trim() +
                /\s*$/.exec(value)![0];
        edits.push({ a: n.arguments[0].getStart(ast), b: n.arguments[0].end, s: `'${id}'` });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(ast);
  for (const e of edits.sort((a, b) => b.a - a.a))
    source = source.slice(0, e.a) + e.s + source.slice(e.b);
  count += edits.length;
  if (edits.length) writeFileSync(file, source);
}
for (const lang of ['en', 'hi', 'es', 'de'])
  writeFileSync(`src/locales/${lang}.json`, JSON.stringify(cats[lang], null, 2) + '\n');
console.log(count, 'significant whitespace message sites recovered');
