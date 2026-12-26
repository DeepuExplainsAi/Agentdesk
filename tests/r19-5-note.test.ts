import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The blocked note is the handover for the three installer builds. Each platform's steps start
// with the web build, so dist/ exists before the desktop runtime is packaged (PR 4 review point).
const note = readFileSync('artifacts/r19-21/notes/r19-5-blocked.md', 'utf8');

function commandsAfter(heading: string): string[] {
  const lines = note.split('\n');
  const start = lines.findIndex((line) => line.includes(heading));
  if (start < 0) return [];
  const out: string[] = [];
  for (const line of lines.slice(start + 1)) {
    if (!/^\s{4}\S/.test(line)) break;
    out.push(line.trim());
  }
  return out;
}

it('the Linux AppImage steps start with the web build', () => {
  const steps = commandsAfter('Step a person runs on a machine with internet access');
  expect(steps[0]).toBe('npm run build');
  expect(steps.indexOf('npm run desktop:build')).toBeGreaterThan(0);
});

it('the Windows and macOS notes say they reuse the same first step', () => {
  expect(note).toMatch(/Windows[^\n]*npm run build/);
  expect(note).toMatch(/macOS[^\n]*npm run build/);
});
