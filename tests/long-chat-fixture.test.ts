import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The long-chat check sends 40 real messages. It must run on the offline demo provider,
// never on an inherited provider with a saved key.
it('the long-chat check pins the demo provider and model', () => {
  const src = readFileSync('scripts/r19-21/long-chat-check.mts', 'utf8');
  const create = src.match(/call\('agent\.create',\s*\{[^}]*\}\)/);
  expect(create?.[0] ?? '').toContain("provider: 'demo'");
  expect(create?.[0] ?? '').toContain("model: 'demo-v1'");
});
