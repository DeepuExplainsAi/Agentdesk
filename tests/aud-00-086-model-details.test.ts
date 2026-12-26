import { it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Core } from '../server/core';
import { Store } from '../server/db';
import { Runtime } from '../server/runtime';
import { Secrets } from '../server/secrets';
import { registerProviders } from '../server/providers';
import { commandSchemas } from '../shared/contracts';

// Spec file 00 (AUD-00-086): per-model details on a custom provider: Model ID, Display Name, Context Window,
// Max Output, Reasoning Efforts and Input modalities. Details must name a listed model, once each.
let core: Core, dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'ad-model-details-'));
  core = new Core(new Store(dir));
  registerProviders(core, new Secrets(core.store), new Runtime(core), {});
});
afterEach(() => {
  core.store.close();
  rmSync(dir, { recursive: true, force: true });
});

const base = { name: 'Custom', baseUrl: 'http://127.0.0.1:9/v1', models: ['alpha', 'beta'] };

it('the schema keeps valid model details and refuses an unknown input modality or a zero context window', () => {
  const save = (commandSchemas as any)['provider.save'];
  const detail = { id: 'alpha', displayName: 'Alpha', contextWindow: 128000, maxOutput: 4096, reasoningEfforts: ['low', 'high'], inputModalities: ['text', 'image'] };
  const ok = save.parse({ ...base, modelDetails: [detail] });
  expect(ok.modelDetails).toEqual([detail]);
  expect(save.safeParse({ ...base, modelDetails: [{ ...detail, inputModalities: ['smell'] }] }).success).toBe(false);
  expect(save.safeParse({ ...base, modelDetails: [{ ...detail, contextWindow: 0 }] }).success).toBe(false);
});

it('stores the details on the provider row', async () => {
  const detail = { id: 'alpha', displayName: 'Alpha', contextWindow: 128000, maxOutput: 4096, reasoningEfforts: ['low'], inputModalities: ['text'] };
  const row = await core.execute('provider.save', { ...base, modelDetails: [detail] });
  expect(row.modelDetails).toEqual([detail]);
  expect(core.store.get<any>('providers', row.id).modelDetails).toEqual([detail]);
});

it('refuses details for a model that is not listed, and duplicate details', async () => {
  await expect(
    core.execute('provider.save', { ...base, modelDetails: [{ id: 'gamma', displayName: 'Gamma' }] }),
  ).rejects.toThrow('not listed');
  await expect(
    core.execute('provider.save', { ...base, modelDetails: [{ id: 'alpha' }, { id: 'alpha' }] }),
  ).rejects.toThrow('once');
});

it('locale strings exist in every language for the model details block', () => {
  const dirLocales = join(process.cwd(), 'src', 'locales');
  const keys = ['modelDetailsTitle', 'modelDetailsHint', 'modelDisplayName', 'modelContextWindow', 'modelMaxOutput', 'modelReasoningEfforts', 'modelInputModalities'];
  const files = readdirSync(dirLocales).filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(12);
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dirLocales, file), 'utf8'));
    for (const key of keys) expect(String(data[key] || ''), file + ':' + key).not.toBe('');
  }
});

it('the editor renders a detail block per listed model and sends modelDetails on save', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'Providers.tsx'), 'utf8');
  expect(src).toContain("tr('modelDetailsTitle')");
  expect(src).toContain('modelDetails: modelDetailsPayload(),');
  expect(src).toContain("tr('modelInputModalities')");
});
