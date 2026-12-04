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
  expect(matches).toHaveLength(2);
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
