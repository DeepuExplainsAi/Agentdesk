import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 00, row 235: the editor shows a working-directory field and a trust warning. The repo has no
// DOM test harness, so this checks the strings the form renders exist in every locale.
const dir = join(process.cwd(), 'src', 'locales');
it('every locale has the working-directory label and the trust warning', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(12);
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    expect(String(data.acpWorkingDirectory || ''), file).not.toBe('');
    expect(String(data.acpTrustWarning || ''), file).not.toBe('');
  }
});

it('the editor form renders both strings', () => {
  const source = readFileSync(join(process.cwd(), 'src', 'components', 'Depth.tsx'), 'utf8');
  expect(source).toContain("tr('acpWorkingDirectory')");
  expect(source).toContain("tr('acpTrustWarning')");
  expect(source).toContain('...(cwd() ? { cwd: cwd() } : {})');
});
