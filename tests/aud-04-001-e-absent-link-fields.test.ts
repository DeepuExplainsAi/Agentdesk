import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// Spec file 04 section 12 (AUD-04-001-E), proof-absent slice: the spec sets bounds for avatar image
// addresses (2,048) and invite links (4,096). The contracts define no such field, so there is no
// value to bound. This test proves the absence so a future field must add its bound with it.
const sources = ['shared/contracts.ts', 'shared/depth-contracts.ts', 'shared/types.ts']
  .map((p) => readFileSync(p, 'utf8'))
  .join('\n');

it('no contract field carries an avatar image address', () => {
  expect(sources).not.toMatch(/avatar\w*(Url|URL|Address|Src|Image|Href)\b/);
});

it('no contract field carries an invite link', () => {
  expect(sources).not.toMatch(/invite\w*(Link|Url|URL|Href)\b/i);
});

it('the profile avatar is stored as a style and eye count only', () => {
  expect(sources).toMatch(/avatarStyle: z\.enum\(\['enamel', 'outline', 'soft'\]\)/);
  expect(sources).toMatch(/avatarEyes: z\.number\(\)\.int\(\)\.min\(0\)\.max\(2\)/);
});
