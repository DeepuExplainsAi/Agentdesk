// AUD-04-036-A: connection-level failures from the provider send call keep their class. Network failure covers
// connection reset, temporary DNS retry, host not found, connection refused, unreachable and socket hangup. A send that
// runs out of time is a timeout failure, not a network failure. The public message text is unchanged.
import { describe, it, expect } from 'vitest';
import { providerSendFailure } from '../server/provider-send-failure';
import { causeOfError } from '../server/failover-causes';
import { PublicError } from '../server/public-error';

const MESSAGE = 'Provider could not be reached. Check endpoint and network access.';

function coded(code: string, message = 'fetch failed') {
  return Object.assign(new TypeError(message), { code });
}

describe('provider send failure classes', () => {
  it.each(['ECONNRESET', 'EAI_AGAIN', 'ENOTFOUND', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_SOCKET'])(
    'network failure for %s',
    (code) => {
      const err = providerSendFailure(coded(code));
      expect(causeOfError(err)).toBe('network');
      expect(err.message).toBe(MESSAGE);
      expect(err).toBeInstanceOf(PublicError);
    },
  );

  it('socket hangup text is a network failure', () => {
    expect(causeOfError(providerSendFailure(new Error('socket hang up')))).toBe('network');
  });

  it('a timed-out send is a timeout failure, not a network failure', () => {
    const timeout = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    const err = providerSendFailure(timeout);
    expect(causeOfError(err)).toBe('timeout');
    expect(err.message).toBe(MESSAGE);
  });

  it('an undici header timeout is a timeout failure', () => {
    expect(causeOfError(providerSendFailure(coded('UND_ERR_HEADERS_TIMEOUT', 'headers timeout')))).toBe('timeout');
  });

  it('an unrecognised transport error is still reported as a network failure', () => {
    expect(causeOfError(providerSendFailure(new TypeError('fetch failed')))).toBe('network');
  });
});
