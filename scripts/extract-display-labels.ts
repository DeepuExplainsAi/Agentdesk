import ts from 'typescript';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
/** Stable English machine identifiers remain untouched; only their displayed labels use these entries. */
const catalog = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
const labels = new Set<string>();
const add = (value: string) => {
  if ((/[a-zA-Z]/.test(value) || /^\d+%$/.test(value)) && !/^(var\(|https?:|[0-9]+$)/.test(value))
    labels.add(value);
};
const walk = (node: ts.Node, all = false) => {
  if (
    ts.isPropertyAssignment(node) &&
    [
      'name',
      'title',
      'description',
      'category',
      'group',
      'heading',
      'hint',
      'choice',
      'action',
    ].includes(node.name.getText().replace(/['"]/g, '')) &&
    ts.isStringLiteral(node.initializer)
  )
    add(node.initializer.text);
  if (ts.isPropertyAssignment(node) && node.name.getText() === 'rights')
    walk(node.initializer, true);
  if (all && ts.isStringLiteral(node)) add(node.text);
  ts.forEachChild(node, (child) => walk(child, all));
};
for (const name of [
  ...readdirSync('src/components').filter((f) => f.endsWith('.tsx')),
  '../App.tsx',
]) {
  const path = 'src/components/' + name;
  const ast = ts.createSourceFile(
    path,
    readFileSync(path, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const visit = (node: ts.Node) => {
    if (
      [
        'NativeSettings.tsx',
        'Settings.tsx',
        'Providers.tsx',
        '../App.tsx',
        'Workflows.tsx',
      ].includes(name) &&
      ts.isVariableDeclaration(node) &&
      ['layouts', 'sections', 'localSections', 'nativeProviders', 'pages', 'kinds'].includes(
        node.name.getText(ast),
      )
    )
      walk(node);
    if (
      ts.isJsxAttribute(node) &&
      node.name.getText(ast) === 'each' &&
      node.initializer &&
      ts.isJsxExpression(node.initializer) &&
      node.initializer.expression
    ) {
      let expression = node.initializer.expression;
      if (ts.isAsExpression(expression)) expression = expression.expression;
      if (ts.isArrayLiteralExpression(expression)) {
        const scan = (part: ts.Node) => {
          if (ts.isArrayLiteralExpression(part)) part.elements.forEach(scan);
          else if (ts.isStringLiteral(part)) add(part.text);
          else walk(part);
        };
        scan(expression);
      }
    }
    if (ts.isCallExpression(node) && node.expression.getText(ast) === 'row')
      node.arguments.slice(0, 2).forEach((a) => {
        if (ts.isStringLiteral(a)) add(a.text);
      });
    ts.forEachChild(node, visit);
  };
  visit(ast);
}
const path = 'shared/catalog.ts';
walk(ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true));
// Dynamic mapping inputs whose values are explicitly authored in navigation/filter registries.
[
  'Preferences',
  'Account',
  'This computer',
  'Agents',
  'People',
  'Server',
  'Storage',
  'Remote desktop',
  'Import',
  'Transfer',
  'Experimental',
  'All',
  'Apps',
  'General',
  'Appearance',
  'Notifications',
  'Voice',
  'Keyboard',
  'Profile',
  'Billing',
  'Invitations',
  'Mobile Connect',
  'App behavior',
  'Dynamic Island',
  'Agent dock',
  'Computer Use',
  'Updates',
  'Providers',
  'Personality',
  'Agent defaults',
  'Memory',
  'Vault',
  'Browser profiles',
  'Routines',
  'Sites',
  'Members',
  'Permissions',
  'Audit log',
].forEach(add);
[
  'idle',
  'working',
  'error',
  'complete',
  'streaming',
  'stopped',
  'queued',
  'held',
  'running',
  'approval',
  'done',
  'failed',
  'skipped',
  'pending',
  'approved',
  'refused',
  'expired',
  'interrupted',
  'killed',
  'exited',
  'timeout',
  'cancelled',
  'rejected',
].forEach(add);
for (const value of labels)
  catalog['m' + createHash('sha256').update(value).digest('hex').slice(0, 12)] ??= value;
writeFileSync('src/locales/en.json', JSON.stringify(catalog, null, 2) + '\n');
for (const locale of ['hi', 'es', 'de']) {
  const path = 'src/locales/' + locale + '.json';
  const previous = JSON.parse(readFileSync(path, 'utf8'));
  writeFileSync(path, JSON.stringify({ ...catalog, ...previous }, null, 2) + '\n');
}
writeFileSync('scripts/display-labels.json', JSON.stringify([...labels].sort(), null, 2) + '\n');
console.log(labels.size + ' authored dynamic display labels registered');
