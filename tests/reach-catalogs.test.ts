import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import ts from 'typescript';
const en = JSON.parse(readFileSync('src/locales/en.json', 'utf8'));
it('keeps every catalog key complete and every extracted static JSX message out of component text', () => {
  for (const locale of ['hi', 'es', 'de']) {
    const c = JSON.parse(readFileSync(`src/locales/${locale}.json`, 'utf8'));
    expect(Object.keys(c).sort()).toEqual(Object.keys(en).sort());
    expect(Object.values(c).every((x) => typeof x === 'string' && x)).toBe(true);
  }
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? walk(dir + '/' + e.name)
        : e.name.endsWith('.tsx')
          ? [dir + '/' + e.name]
          : [],
    );
  const violations: string[] = [];
  for (const file of walk('src')) {
    const ast = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (n: ts.Node) => {
      if (ts.isJsxText(n) && /[a-zA-Z]/.test(n.text.trim())) violations.push(file + ':' + n.pos);
      ts.forEachChild(n, visit);
    };
    visit(ast);
  }
  expect(violations).toEqual([]);
});
it('ships distinct readable foreground/background pairs for each base theme', () => {
  const css = readFileSync('src/tokens.css', 'utf8');
  const matches = [
    ...css.matchAll(/--readable-background:\s*([^;]+);\s*--readable-foreground:\s*([^;]+);/g),
  ];
  expect(matches).toHaveLength(4);
  const luminance = (hex: string) => {
    const v = hex
      .trim()
      .slice(1)
      .match(/../g)!
      .map((h) => parseInt(h, 16) / 255)
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  for (const m of matches) {
    const a = luminance(m[1]),
      b = luminance(m[2]);
    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
  }
});
it('preserves readable boundaries before appended adapter, device, backup and connector names', () => {
  const appended = [
    'm07905be18482',
    'm5bcf311b19d8',
    'm8690597fde16',
    'me163e981a3b6',
    'm6b6c7b43972a',
    'mae4c706e1472',
    'mc1bea76e7c93',
    'mdbb99a7035f5',
    'm98684a405f8a',
    'm1a2303ede074',
    'm0538f609d959',
  ];
  for (const locale of ['en', 'hi', 'es', 'de']) {
    const catalog = JSON.parse(readFileSync(`src/locales/${locale}.json`, 'utf8'));
    for (const key of appended) expect(catalog[key], `${locale}:${key}`).toMatch(/\s$/);
    expect(catalog.m3b2fe03e3689).toMatch(/\s$/);
    expect(catalog.m277089d91c0b).toMatch(/^\s/);
    for (const key of ['mbdecc2178e6d', 'ma9a14d96a338', 'm0f29ef3011d1'])
      expect(catalog[key]).toMatch(/^\s.*\s$/);
  }
});

it('keeps interpolation fields and protocol option values stable across translated labels', () => {
  for (const locale of ['hi', 'es', 'de']) {
    const catalog = JSON.parse(readFileSync(`src/locales/${locale}.json`, 'utf8'));
    for (const [key, value] of Object.entries(en) as [string, string][]) {
      expect((catalog[key].match(/\{\w+\}/g) || []).sort(), `${locale}:${key}`).toEqual(
        (value.match(/\{\w+\}/g) || []).sort(),
      );
    }
  }
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? walk(dir + '/' + e.name)
        : e.name.endsWith('.tsx')
          ? [dir + '/' + e.name]
          : [],
    );
  const violations: string[] = [];
  for (const path of walk('src')) {
    const ast = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (
        ts.isJsxElement(node) &&
        node.openingElement.tagName.getText(ast) === 'option' &&
        !node.openingElement.attributes.properties.some(
          (p) => ts.isJsxAttribute(p) && p.name.getText(ast) === 'value',
        )
      ) {
        const expression = node.children.find(ts.isJsxExpression)?.expression;
        if (
          expression &&
          ts.isCallExpression(expression) &&
          expression.expression.getText(ast) === 'tr'
        )
          violations.push(path + ':' + node.pos);
      }
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
  expect(violations).toEqual([]);
});

it('requires an authored translation or a reviewed invariant, registers dynamic labels, and never translates protocol props', () => {
  const reviewed = JSON.parse(readFileSync('scripts/locale-invariants.json', 'utf8'));
  for (const locale of ['hi', 'es', 'de']) {
    const catalog = JSON.parse(readFileSync(`src/locales/${locale}.json`, 'utf8'));
    const unreviewed = Object.entries(en).filter(
      ([key, value]) =>
        catalog[key] === value && !reviewed[locale].includes((value as string).trim()),
    );
    expect(unreviewed, locale).toEqual([]);
  }
  const english = new Set(Object.values(en).map((v: any) => v.trim()));
  const displayLabels = JSON.parse(readFileSync('scripts/display-labels.json', 'utf8')) as string[];
  expect(displayLabels.filter((value) => !english.has(value))).toEqual([]);
  const paths = [
    'src/App.tsx',
    ...readdirSync('src/components')
      .filter((p) => p.endsWith('.tsx'))
      .map((p) => 'src/components/' + p),
  ];
  const invalid: string[] = [];
  for (const path of paths) {
    const ast = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (
        ts.isJsxAttribute(node) &&
        ['name', 'value', 'when', 'checked'].includes(node.name.getText(ast)) &&
        node.initializer &&
        /\b(label|displayLabel)\(/.test(node.initializer.getText(ast))
      )
        invalid.push(path + ':' + node.pos);
      ts.forEachChild(node, visit);
    };
    visit(ast);
  }
  expect(invalid).toEqual([]);
  const source = readFileSync('src/i18n.ts', 'utf8');
  expect(source).not.toContain('row[key] ||');
  expect(source).toContain('Missing localized message:');
});

it('localizes authored destructured labels and the bundled connection registry without translating protocol values', () => {
  const paths = readdirSync('src/components')
    .filter((p) => p.endsWith('.tsx'))
    .map((p) => 'src/components/' + p);
  const violations: string[] = [];
  for (const path of paths) {
    const source = ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const visit = (node: ts.Node) => {
      if (
        ts.isJsxExpression(node) &&
        node.expression &&
        ts.isIdentifier(node.expression) &&
        ['label', 'hint', 'n', 'd'].includes(node.expression.text) &&
        (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
      )
        violations.push(path + ':' + node.pos);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  expect(violations).toEqual([]);
  const registry = JSON.parse(readFileSync('config/connections.json', 'utf8'));
  const values = new Set(Object.values(en));
  for (const entry of registry)
    for (const property of ['name', 'description', 'state'])
      expect(values.has(entry[property]), entry[property]).toBe(true);
  for (const state of ['unavailable', 'connected', 'needs credentials'])
    expect(values.has(state)).toBe(true);
});

it('registers every persisted tool outcome in every language before rendering traces', async () => {
  const { catalogs, label } = await import('../src/i18n');
  const outcomes: Record<import('../shared/types').WorkStep['outcome'], true> = {
    running: true,
    done: true,
    error: true,
    unknown: true,
  };
  for (const outcome of Object.keys(outcomes)) {
    expect(() => label(outcome), outcome).not.toThrow();
    const key = Object.entries(en).find(([, value]) => value === outcome)![0];
    for (const [locale, catalog] of Object.entries(catalogs))
      expect((catalog as Record<string, string>)[key], locale + ':' + outcome).toBeTruthy();
  }
});
