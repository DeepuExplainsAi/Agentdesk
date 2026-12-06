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
  const expression = (node: ts.Expression): string | undefined => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      return /[a-zA-Z]/.test(node.text) ? `tr('${key(node.text)}')` : undefined;
    if (ts.isConditionalExpression(node)) {
      const yes = expression(node.whenTrue),
        no = expression(node.whenFalse);
      return yes || no
        ? `${node.condition.getText(ast)} ? ${yes || node.whenTrue.getText(ast)} : ${no || node.whenFalse.getText(ast)}`
        : undefined;
    }
    if (
      ts.isBinaryExpression(node) &&
      [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        node.operatorToken.kind,
      )
    ) {
      const right = expression(node.right);
      return right
        ? `${node.left.getText(ast)} ${node.operatorToken.getText(ast)} ${right}`
        : undefined;
    }
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const left = expression(node.left),
        right = expression(node.right);
      return left || right
        ? `(${left || node.left.getText(ast)}) + (${right || node.right.getText(ast)})`
        : undefined;
    }
    if (ts.isTemplateExpression(node)) {
      let text = node.head.text;
      const values: string[] = [];
      node.templateSpans.forEach((span, i) => {
        text += `{v${i}}` + span.literal.text;
        values.push(`v${i}: ${span.expression.getText(ast)}`);
      });
      if (!/[a-zA-Z]/.test(text.replace(/\{v[0-9]+\}/g, ''))) return;
      return `tr('${key(text)}', { ${values.join(', ')} })`;
    }
  };
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isJsxElement(node.parent) ||
        ts.isJsxFragment(node.parent) ||
        (ts.isJsxAttribute(node.parent) &&
          ['title', 'placeholder', 'aria-label', 'alt', 'label', 'description'].includes(
            node.parent.name.getText(ast),
          )))
    ) {
      const value = expression(node.expression);
      if (value)
        edits.push({ start: node.expression.getStart(ast), end: node.expression.end, text: value });
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.getText(ast) === 'notify' &&
      node.arguments[0]
    ) {
      const value = expression(node.arguments[0]);
      if (value)
        edits.push({
          start: node.arguments[0].getStart(ast),
          end: node.arguments[0].end,
          text: value,
        });
    }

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
      ['title', 'placeholder', 'aria-label', 'alt', 'label', 'description'].includes(
        node.name.getText(ast),
      ) &&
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
