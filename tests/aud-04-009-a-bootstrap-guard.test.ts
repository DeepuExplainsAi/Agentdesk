// AUD-04-009-A: packaged bootstrap guard. A syntax failure or a module-resolution failure raised while the runtime entry
// loads is a fatal installation corruption trigger. Other failures are not. Uses real failures from real imports.
import { describe, it, expect } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';

// Runs a real Node import in a child process and returns the loader's error name and code.
function nodeImportError(file: string): Error {
  const script = `try { await import(${JSON.stringify(file)}); } catch (e) { console.log(JSON.stringify({ name: e.name, code: e.code ?? null })); }`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
  const seen = JSON.parse(r.stdout.trim().split('\n').pop() ?? '{}') as { name: string; code: string | null };
  return Object.assign(new Error('node import failed'), { name: seen.name, code: seen.code ?? undefined });
}
import { bootstrapTrigger } from '../server/bootstrap-guard';

describe('bootstrap trigger classification', () => {
  it('treats a SyntaxError as fatal corruption', () => {
    expect(bootstrapTrigger(new SyntaxError('Unexpected token'))).toBe('fatal-corruption');
  });

  it('treats a module-not-found error as fatal corruption', () => {
    expect(bootstrapTrigger(Object.assign(new Error('missing'), { code: 'ERR_MODULE_NOT_FOUND' }))).toBe(
      'fatal-corruption',
    );
    expect(bootstrapTrigger(Object.assign(new Error('missing'), { code: 'MODULE_NOT_FOUND' }))).toBe(
      'fatal-corruption',
    );
  });

  it('does not treat other failures as fatal corruption', () => {
    expect(bootstrapTrigger(new Error('database locked'))).toBe('none');
  });

  it('classifies a real syntax error from a real Node import', () => {
    const dir = mkdtempSync(join(tmpdir(), 'boot-'));
    const file = join(dir, 'broken.mjs');
    writeFileSync(file, 'export const x = ;');
    expect(bootstrapTrigger(nodeImportError(file))).toBe('fatal-corruption');
  });

  it('classifies a real missing-module import from Node', () => {
    expect(bootstrapTrigger(nodeImportError(join(tmpdir(), 'does-not-exist-' + Date.now() + '.mjs')))).toBe(
      'fatal-corruption',
    );
  });
});
