import ts from 'typescript';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const english = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? walk(dir + '/' + e.name)
      : e.name.endsWith('.tsx')
        ? [dir + '/' + e.name]
        : [],
  );
let fixed = 0;
for (const path of walk('src')) {
  const source = readFileSync(path, 'utf8'),
    ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits: { at: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxElement(node) &&
      node.openingElement.tagName.getText(ast) === 'option' &&
      !node.openingElement.attributes.properties.some(
        (p) => ts.isJsxAttribute(p) && p.name.getText(ast) === 'value',
      )
    ) {
      const child = node.children.find(ts.isJsxExpression)?.expression;
      if (
        child &&
        ts.isCallExpression(child) &&
        child.expression.getText(ast) === 'tr' &&
        child.arguments.length === 1 &&
        ts.isStringLiteral(child.arguments[0])
      ) {
        const value = english[child.arguments[0].text];
        if (typeof value === 'string') {
          edits.push({
            at: node.openingElement.end - 1,
            text: ` value={${JSON.stringify(value)}}`,
          });
          fixed++;
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  let result = source;
  for (const e of edits.sort((a, b) => b.at - a.at))
    result = result.slice(0, e.at) + e.text + result.slice(e.at);
  if (edits.length) writeFileSync(path, result);
}
console.log(fixed + ' option values preserved independently from translated labels');
