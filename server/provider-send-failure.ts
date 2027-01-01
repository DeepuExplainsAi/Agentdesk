// Spec file 04 (AUD-04-036-A): the provider send call's connection-level failures keep their class. A timed-out send is a
// timeout failure; every other transport failure is a network failure. The public message text is unchanged.
import { PublicError } from './public-error';
import { causeOfError, type FailoverCause } from './failover-causes';

export const PROVIDER_UNREACHABLE_MESSAGE = 'Provider could not be reached. Check endpoint and network access.';

export function providerSendFailure(error: unknown): PublicError & { transportCause: FailoverCause } {
  const transportCause: FailoverCause = causeOfError(error) === 'timeout' ? 'timeout' : 'network';
  return Object.assign(new PublicError(PROVIDER_UNREACHABLE_MESSAGE), { transportCause });
}
