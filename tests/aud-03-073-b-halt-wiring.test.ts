import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// AUD-03-073-B: the startup halt marker is wired. A newer database writes a schema-1 halt marker (keeping the fields the
// existing newer-schema test reads). A failed store open writes a startup-failed marker, and a running boot clears it.
const db = readFileSync(join(process.cwd(), 'server', 'db.ts'), 'utf8');
const entry = readFileSync(join(process.cwd(), 'server', 'index.ts'), 'utf8');

it('the newer-database halt is written as a schema-1 halt marker', () => {
  expect(db).toMatch(/import \{[^}]*\bcreateHaltMarker\b[^}]*\} from '\.\/start-halt';/);
  expect(db).toMatch(/createHaltMarker\(\{\s*reason: 'newer-database'/);
  expect(db).toContain('newer-database-halt.json');
});

it('a failed store open writes a startup-failed halt marker and rethrows', () => {
  expect(entry).toMatch(/import \{[^}]*\bwriteHaltMarker\b[^}]*\} from '\.\/start-halt';/);
  expect(entry).toContain("reason: 'startup-failed'");
  expect(entry).toContain("join(dir, 'start-halt.json')");
  expect(entry).toMatch(/catch \(error\)[\s\S]{0,400}throw error/);
});

it('a running boot clears the startup halt marker', () => {
  const listen = entry.indexOf('const server = app.listen(');
  expect(entry.indexOf('clearHaltMarker(', listen)).toBeGreaterThan(listen);
});
