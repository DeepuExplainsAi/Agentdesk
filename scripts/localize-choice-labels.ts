import ts from 'typescript';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
/** Translate display only: callbacks and submitted values keep the original protocol strings. */
const known = new Set(
  Object.values(JSON.parse(readFileSync('src/locales/en.json', 'utf8'))).map((v: any) => v.trim()),
);
for (const file of [
  ...readdirSync('src/components').filter((p) => p.endsWith('.tsx')),
  '../App.tsx',
]) {
  const path = 'src/components/' + file,
    source = readFileSync(path, 'utf8');
  const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits: { start: number; end: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(ast) === 'For') {
      const each = node.openingElement.attributes.properties.find(
        (a) => ts.isJsxAttribute(a) && a.name.getText(ast) === 'each',
      ) as ts.JsxAttribute | undefined;
      let expression =
        each?.initializer && ts.isJsxExpression(each.initializer)
          ? each.initializer.expression
          : undefined;
      if (expression && ts.isAsExpression(expression)) expression = expression.expression;
      if (
        expression &&
        ts.isArrayLiteralExpression(expression) &&
        expression.elements.length &&
        expression.elements.every((e) => ts.isStringLiteral(e) && known.has(e.text.trim()))
      ) {
        const child = node.children.find(
          (n) => ts.isJsxExpression(n) && n.expression && ts.isArrowFunction(n.expression),
        ) as ts.JsxExpression | undefined;
        const arrow = child?.expression as ts.ArrowFunction | undefined;
        const param = arrow?.parameters[0]?.name;
        if (arrow && param && ts.isIdentifier(param)) {
          const rewrite = (n: ts.Node) => {
            if (
              ts.isJsxExpression(n) &&
              n.expression &&
              ts.isIdentifier(n.expression) &&
              n.expression.text === param.text &&
              (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))
            ) {
              edits.push({
                start: n.expression.getStart(ast),
                end: n.expression.end,
                text: `displayLabel(${param.text})`,
              });
              if (
                ts.isJsxElement(n.parent) &&
                n.parent.openingElement.tagName.getText(ast) === 'option' &&
                !n.parent.openingElement.attributes.properties.some(
                  (a) => ts.isJsxAttribute(a) && a.name.getText(ast) === 'value',
                )
              ) {
                const end = n.parent.openingElement.tagName.end;
                edits.push({ start: end, end, text: ` value={${param.text}}` });
              }
            }
            ts.forEachChild(n, rewrite);
          };
          rewrite(arrow.body);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  if (!edits.length) continue;
  let result = source;
  for (const edit of edits.sort((a, b) => b.start - a.start))
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  result =
    `import { label as displayLabel } from '${file.startsWith('../') ? './' : '../'}i18n';\n` +
    result;
  writeFileSync(path, result);
  console.log(file, edits.length);
}
