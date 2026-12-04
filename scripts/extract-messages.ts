import ts from 'typescript';
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? files(dir + '/' + e.name)
      : e.name.endsWith('.tsx')
        ? [dir + '/' + e.name]
        : [],
  );
const catalog: Record<string, string> = existsSync('src/locales/en.json')
  ? JSON.parse(readFileSync('src/locales/en.json', 'utf8'))
  : {};
for (const file of files('src')) {
  const source = readFileSync(file, 'utf8'),
    ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX),
    edits: { start: number; end: number; text: string }[] = [];
  const key = (value: string) => {
    const id = 'm' + createHash('sha256').update(value).digest('hex').slice(0, 12);
    catalog[id] = value;
    return id;
  };
  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node)) {
      const lines = node.text.split(/\r\n|\n|\r/);
      let last = 0;
      for (let i = 0; i < lines.length; i++) if (/[^ \t]/.test(lines[i])) last = i;
      let value = '';
      for (let i = 0; i < lines.length; i++) {
        let line = lines[i].replace(/\t/g, ' ');
        if (i !== 0) line = line.replace(/^ +/, '');
        if (i !== lines.length - 1) line = line.replace(/ +$/, '');
        if (line) {
          value += line;
          if (i !== last) value += ' ';
        }
      }
      if (value && /[a-zA-Z]/.test(value))
        edits.push({ start: node.pos, end: node.end, text: `{tr('${key(value)}')}` });
    }
    if (
      ts.isJsxAttribute(node) &&
      ['title', 'placeholder', 'aria-label', 'alt', 'label'].includes(node.name.getText(ast)) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      /[a-zA-Z]/.test(node.initializer.text)
    )
      edits.push({
        start: node.initializer.getStart(ast),
        end: node.initializer.end,
        text: `{tr('${key(node.initializer.text)}')}`,
      });
    ts.forEachChild(node, visit);
  };
  visit(ast);
  if (!edits.length) continue;
  let result = source;
  for (const e of edits.sort((a, b) => b.start - a.start))
    result = result.slice(0, e.start) + e.text + result.slice(e.end);
  const depth = file.split('/').length - 2;
  if (!result.includes('import { t as tr }'))
    result = `import { t as tr } from '${depth ? '../'.repeat(depth) : './'}i18n';\n` + result;
  writeFileSync(file, result);
}
mkdirSync('src/locales', { recursive: true });
writeFileSync('src/locales/en.json', JSON.stringify(catalog, null, 2) + '\n');
for (const lang of ['hi', 'es', 'de']) {
  const path = `src/locales/${lang}.json`;
  const previous = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  writeFileSync(path, JSON.stringify({ ...catalog, ...previous }, null, 2) + '\n');
}
console.log(Object.keys(catalog).length, 'static JSX messages extracted');
