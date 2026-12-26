import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Spec file 00 row 91 (AI strategy and telemetry consent): free/local or paid model choice, an analytics opt-in toggle
// card that writes analytics.optIn, and a legal acknowledgement that gates the continue button.
const dir = join(process.cwd(), 'src', 'locales');
const keys = [
  'aiStrategyTitle',
  'aiStrategyFree',
  'aiStrategyFreeHint',
  'aiStrategyPaid',
  'aiStrategyPaidHint',
  'analyticsTitle',
  'analyticsHint',
  'legalAcknowledge',
  'strategyContinue',
  'analyticsSaveFailed',
];

it('every locale has the AI strategy and consent strings', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  expect(files.length).toBe(12);
  for (const file of files) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    for (const key of keys) expect(String(data[key] || ''), file + ':' + key).not.toBe('');
  }
});

it('the analytics card writes analytics.optIn and the switch shows its state', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'AiStrategy.tsx'), 'utf8');
  expect(src).toContain("command('analytics.optIn', { optIn: next })");
  expect(src).toContain('role="switch"');
  expect(src).toContain("aria-checked={analytics() ? 'true' : 'false'}");
});

it('continue stays disabled until the legal acknowledgement is ticked', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'AiStrategy.tsx'), 'utf8');
  expect(src).toMatch(/disabled=\{!accepted\(\)/);
  expect(src).toContain("tr('strategyContinue')");
});

it('the team start button opens the strategy step and the step continues to onStart', () => {
  const src = readFileSync(join(process.cwd(), 'src', 'components', 'Onboarding.tsx'), 'utf8');
  expect(src).toContain("onClick={() => setScreen('strategy')}");
  expect(src).toContain("when={screen() === 'strategy'}");
  expect(src).toContain('<AiStrategy');
  expect(src).toContain('onFree={props.onStart}');
  expect(src).toContain('onPaid={props.onProviders}');
});
