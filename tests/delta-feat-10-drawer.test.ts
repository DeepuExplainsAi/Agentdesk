import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { it, expect } from 'vitest';

// 0.96.7 delta (DLT-FEAT-10, runs drawer): search and status filter over the runs, and a stop-all control that
// calls workflow.runs.drawer.act (DLT-ACT-019). Source-text proof: Vitest cannot import .tsx.
const KEYS = ['m5a1d0c3e7f21', 'm5a1d0c3e7f22', 'm5a1d0c3e7f23'];
const source = readFileSync(resolve('src/components/Workflows.tsx'), 'utf8');

it('the runs drawer has a search box, a status filter and a stop-all control wired to the action', () => {
  expect(source).toContain('class="runs-search"');
  expect(source).toContain('class="runs-status"');
  expect(source).toContain('class="runs-stop-all"');
  expect(source).toContain("act('workflow.runs.drawer.act', { action: 'stopAll', workflowId: workflow()?.id })");
  for (const k of KEYS) expect(source).toContain(`tr('${k}')`);
});

it('the drawer labels exist with non-empty values in every locale file', () => {
  const dir = resolve('src/locales');
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  for (const f of files) {
    const data = JSON.parse(readFileSync(resolve(dir, f), 'utf8'));
    for (const k of KEYS) {
      expect(typeof data[k], `${f} ${k}`).toBe('string');
      expect(data[k].trim().length, `${f} ${k}`).toBeGreaterThan(0);
    }
  }
});
