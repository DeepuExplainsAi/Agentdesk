// AUD-04-038-B: an HTTP 410 from a provider is classified as model-not-found on the error the turn receives.
// Failover is unchanged: the spec's taxonomy names the class but no failover rule, so the cause stays 'other'.
import { describe, expect, it } from 'vitest';
import { providerFailure } from '../server/providers';
import { causeOfError } from '../server/failover-causes';
import { providerErrorReason } from '../server/providers';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('model-not-found classification on the provider HTTP path', () => {
  it('a 410 gives the model_not_found reason and keeps the plain sentence', () => {
    const error = providerFailure(410, '{}', 'Fixture');
    expect(error.reason).toBe('model_not_found');
    expect(error.message).toBe('Provider returned HTTP 410. Check the model is still available for this key.');
  });

  it('the reason is derived from the status alone', () => {
    expect(providerErrorReason(410)).toBe('model_not_found');
    expect(providerErrorReason(404)).toBe('other');
    expect(providerErrorReason(401)).toBe('auth');
    expect(providerErrorReason(429)).toBe('rate_limited');
    expect(providerErrorReason(503)).toBe('unavailable');
  });

  it('a 410 still fails over as before (cause other), so no failover rule changes', () => {
    expect(causeOfError(providerFailure(410, '{}', 'Fixture'))).toBe('other');
  });

  it('a usage refusal carried on a 410 keeps the usage reason', () => {
    const error = providerFailure(410, '{"error":{"code":"insufficient_quota"}}', 'Fixture');
    expect(error.reason).toBe('rate_limited');
    expect(error.limit).toBe('usage');
  });
});

describe('the reason reaches stored turns and backups', () => {
  it('the backup schema and the shared reason type both accept model_not_found', () => {
    const backup = readFileSync(join(process.cwd(), 'server', 'backup.ts'), 'utf8');
    const shared = readFileSync(join(process.cwd(), 'shared', 'types.ts'), 'utf8');
    expect(backup).toContain("'model_not_found'");
    expect(shared).toContain("'model_not_found'");
  });
});
