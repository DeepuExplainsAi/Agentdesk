import { readFileSync } from 'node:fs';
import { it, expect } from 'vitest';

// Every disabled control in Settings must carry a visible one-line Coming-soon reason with the
// shared reason class, so the settings sweep can check it. The provider rows are disabled.
it('each disabled native provider row shows its reason with the shared reason class', () => {
  const src = readFileSync('src/components/Providers.tsx', 'utf8');
  const row = src.match(/<button class="provider-list-row" disabled[\s\S]*?<\/button>/);
  expect(row).not.toBeNull();
  expect(row![0]).toMatch(/<small class="soon-reason">\{tr\('r16ProviderUnavailable'\)\}<\/small>/);
});
