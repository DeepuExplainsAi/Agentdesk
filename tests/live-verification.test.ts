import { expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { loadCatalog, registerLocalCatalog } from '../server/local-catalog';
import {
  assertFreeModel,
  digest,
  redact,
  safeFailure,
  selectFreeModels,
  until,
} from '../scripts/live-checks';

it('refuses automatic routing, paid models, malformed IDs and misleading free substrings', () => {
  for (const value of [
    undefined,
    1,
    '',
    'auto',
    'team/model',
    'team/model:free/paid',
    'team/model:free\n',
    'team/model free',
  ])
    expect(() => assertFreeModel(value)).toThrow();
  expect(() => assertFreeModel('team/model:free')).not.toThrow();
});
it('bounds the complete model ID to the existing contract limit', () => {
  expect(() => assertFreeModel('x'.repeat(115) + ':free')).not.toThrow();
  expect(() => assertFreeModel('x'.repeat(116) + ':free')).toThrow();
});
it('selects only zero-priced free models with explicit tool support, deduplicated and bounded', () => {
  const row = (id: string, prompt: unknown = '0', tools: string[] = ['tools']) => ({
    id,
    pricing: { prompt, completion: '0' },
    supported_parameters: tools,
  });
  expect(
    selectFreeModels({
      data: [
        row('z:free'),
        row('a:free'),
        row('a:free'),
        row('b:free'),
        row('c:free'),
        row('paid'),
        row('p:free', '0.1'),
        row('t:free', '0', []),
        { id: 'missing:free' },
      ],
    }),
  ).toEqual(['a:free', 'b:free', 'c:free']);
});
it('does not interpret missing pricing or malformed catalogs as free access', () => {
  expect(
    selectFreeModels({ data: [{ id: 'x:free', pricing: {}, supported_parameters: ['tools'] }] }),
  ).toEqual([]);
  for (const value of [undefined, null, [], {}, { data: {} }])
    expect(() => selectFreeModels(value)).toThrow();
});
it('redacts repeated private values including overlapping values before publishing evidence', () => {
  const value = 'fictional-private-value';
  expect(redact(`${value} ${value} prefix`, ['fictional-private', value, ''])).toBe(
    '[REDACTED] [REDACTED] prefix',
  );
  expect(digest('evidence')).toHaveLength(64);
});
it('keeps credential-bearing exception messages out of diagnostic summaries', () => {
  const error = Object.assign(new TypeError('Never publish this arbitrary message'), {
    cause: { code: 'ECONNRESET' },
  });
  expect(safeFailure(error)).toEqual({ type: 'TypeError', code: 'ECONNRESET' });
  expect(safeFailure({ name: 'private-value', cause: { code: 'private value' } })).toEqual({
    type: 'Error',
  });
});
it('uses bounded observations instead of declaring a pending condition passed', async () => {
  await until(() => true, 1);
  await expect(until(() => false, 1)).rejects.toThrow('deadline');
});
it('ships hash-verified original templates for both requested roles', () => {
  const catalog = loadCatalog(
    readFileSync('config/catalog.json', 'utf8'),
    readFileSync('config/catalog.sha256', 'utf8'),
  );
  for (const id of ['chief-of-staff', 'dr-eggbot']) {
    const entry = catalog.find((r) => r.id === id)!;
    expect(entry.kind).toBe('agent');
    expect(entry.content.length).toBeGreaterThan(200);
    expect(entry.content).toMatch(/(?:confirmed|evidence)/);
  }
});
it('installs each prebuilt agent and explicitly rebinds it without changing its original instructions', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'live-template-contract-'));
  const core = new Core(new Store(dir));
  registerLocalCatalog(core);
  core.store.put('providers', { id: 'fixture-live', models: ['local/check:free'], enabled: true });
  try {
    for (const id of ['chief-of-staff', 'dr-eggbot']) {
      const installed = await core.execute('catalog.install', { id });
      const original = core.require<any>('agents', installed.recordId).instructions;
      const rebound = await core.execute('agent.update', {
        id: installed.recordId,
        provider: 'fixture-live',
        model: 'local/check:free',
      });
      expect(rebound.instructions).toBe(original);
      expect(rebound.provider).toBe('fixture-live');
      assertFreeModel(rebound.model);
      expect((await core.execute('catalog.install', { id })).recordId).toBe(installed.recordId);
    }
    expect(core.snapshot().deliveries).toHaveLength(0);
  } finally {
    core.store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
it('scans binary chunk boundaries and consumes bounded history objects without printing searched bytes', () => {
  const output = execFileSync(
    process.platform === 'win32' ? 'python' : 'python3',
    [
      '-c',
      [
        'import importlib.util, io, sys',
        'sys.dont_write_bytecode = True',
        "s=importlib.util.spec_from_file_location('private_scan','scripts/scan-private-values.py')",
        'm=importlib.util.module_from_spec(s); s.loader.exec_module(m)',
        "v=b'fixture-private-value'",
        "assert m.contains(io.BytesIO(b'x'*65530+v+b'end'),[v])",
        "assert not m.contains(io.BytesIO(b'ordinary data'),[v])",
        "f=io.BytesIO(v+b'\\nnext-object')",
        'assert m.contains(f,[v],len(v))',
        "assert f.read()==b'\\nnext-object'",
        "try: m.contains(io.BytesIO(b'short'),[v],100)",
        'except OSError: pass',
        "else: raise AssertionError('truncation accepted')",
        "print('PASS')",
      ].join('\n'),
    ],
    { encoding: 'utf8' },
  );
  expect(output.trim()).toBe('PASS');
});
