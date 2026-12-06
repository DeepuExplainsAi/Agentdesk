import { expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import postcss from 'postcss';
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n).replaceAll('\\', '/');
    return statSync(p).isDirectory() ? files(p) : [p];
  });
it('keeps all application color literals in the single token file', () => {
  const violations: string[] = [];
  for (const file of [...files('src'), ...files('server'), ...files('shared'), 'index.html'].filter(
    (p) => /\.(css|tsx?|svg|html)$/.test(p) && p !== 'src/tokens.css',
  )) {
    const text = readFileSync(file, 'utf8');
    if (
      /#[\da-f]{3,8}\b/i.test(text) ||
      /\b(?:rgb|rgba|hsl|hsla|oklch|lab|color-mix)\(/i.test(text)
    )
      violations.push(file);
  }
  expect(violations).toEqual([]);
});
it('uses tokens for CSS design declarations, not parallel spacing/font/shadow palettes', () => {
  const violations: string[] = [];
  for (const file of files('src').filter((p) => p.endsWith('.css') && p !== 'src/tokens.css'))
    postcss.parse(readFileSync(file, 'utf8')).walkDecls((d) => {
      if (
        /^(color|background.*|border.*|font.*|padding.*|margin.*|.*gap|.*radius|.*shadow|letter-spacing|line-height|width|min-width|max-width|height|min-height|max-height|top|bottom|left|right|inset.*)$/.test(
          d.prop,
        ) &&
        !/^var\(--[\w-]+\)$|^(inherit|initial|unset|revert)$/.test(d.value)
      )
        violations.push(`${file}:${d.source?.start?.line} ${d.prop}: ${d.value}`);
    });
  expect(violations).toEqual([]);
});
it('keeps identity artwork in the single assets folder', () => {
  expect(readFileSync('src/components/Avatar.tsx', 'utf8')).toContain('../assets/Avatar');
  expect(readFileSync('src/components/Icon.tsx', 'utf8')).toContain('../assets/Icon');
  for (const file of ['Logo.tsx', 'Avatar.tsx', 'Icon.tsx', 'avatar-shapes.ts'])
    expect(readFileSync('src/assets/' + file, 'utf8').length).toBeGreaterThan(0);
});
