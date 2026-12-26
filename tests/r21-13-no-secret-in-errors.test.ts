import { it, expect } from 'vitest';
import { publicMessage } from '../server/public-error';
import { redactArguments } from '../server/audit';
import { providerHttpMessage } from '../server/providers';

const SECRET = 'sk-live-SECRETVALUE1234567890';

it('an internal error that carries a secret is replaced by a generic line', () => {
  const text = publicMessage(new Error('upstream rejected ' + SECRET));
  expect(text).not.toContain(SECRET);
  expect(text).toMatch(/Operation failed/);
});

it('audit arguments redact secret keys and secret-looking values', () => {
  const out = JSON.stringify(
    redactArguments({ apiKey: SECRET, nested: { token: 'plain-token' }, header: 'Bearer ' + SECRET, note: 'ok' }),
  );
  expect(out).not.toContain(SECRET);
  expect(out).not.toContain('plain-token');
  expect(out).toContain('ok');
});

it('a provider HTTP message never includes the key', () => {
  for (const status of [401, 403, 429, 500, 503]) expect(providerHttpMessage(status)).not.toContain(SECRET);
});
