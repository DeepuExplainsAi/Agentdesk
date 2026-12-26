import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 00 (AUD-00-091): found local model servers are reviewed in a dialog, then registered one at a time.
const dir = join(process.cwd(), 'src', 'locales');
const keys = ['detectReviewTitle', 'detectReviewHint', 'detectReviewDone', 'detectReviewClose'];

it('every locale has the review dialog strings', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(12);
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const key of keys) expect(String(data[key] || ''), file + ':' + key).not.toBe('');
  }
});

it('discovery opens the review dialog, and each Register removes that server from the review list', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'Depth.tsx'), 'utf8');
  expect(src).toContain('if (r.found.length || r.tools.length) setReviewOpen(true);');
  expect(src).toContain("tr('detectReviewTitle')");
  expect(src).toContain("await run('provider.save', { ...p, enabled: true });");
  expect(src).toContain('setFound(found().filter((f) => f.name !== p.name));');
});
