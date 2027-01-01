import { randomBytes } from 'node:crypto';
import { PublicError } from './public-error';

// Spec file 00 (AUD-00-081-A): pasted-URL sign-in relay. When the browser cannot return to this app,
// the user pastes the redirect URL. Only a URL that carries this sign-in's state and a code is used.
const MAX_PASTED_URL = 4096;

export function parsePastedAuthorization(pasted: string, expectedState: string): { code: string } {
  const text = pasted.trim();
  if (text.length > MAX_PASTED_URL) throw new PublicError('Pasted address is too long');
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new PublicError('Paste the full redirect URL from the sign-in page');
  }
  if (url.searchParams.get('state') !== expectedState) {
    throw new PublicError('The pasted URL does not match this sign-in (state mismatch)');
  }
  const code = url.searchParams.get('code');
  if (!code) throw new PublicError('The pasted URL carries no authorization code');
  return { code };
}

// Spec file 00 (AUD-00-081-B): device-code login. The user enters the code at the verification
// address while this app polls the token endpoint until the provider approves, denies or expires it.
export type FormPoster = (url: string, form: Record<string, string>) => Promise<Record<string, unknown>>;
export type DeviceState = 'waiting' | 'approved' | 'denied' | 'expired';
export type DeviceSession = {
  userCode: string;
  verificationUri: string;
  intervalSeconds: number;
  state: DeviceState;
  token?: string;
  poll(): Promise<DeviceState>;
};

const SLOW_DOWN_STEP_SECONDS = 5;
const DEVICE_GRANT = 'urn:ietf:params:oauth:grant-type:device_code';

export async function startDeviceLogin(
  endpoints: { deviceUrl: string; tokenUrl: string },
  post: FormPoster,
  clientId: string,
): Promise<DeviceSession> {
  const reply = await post(endpoints.deviceUrl, { client_id: clientId });
  const userCode = typeof reply.user_code === 'string' ? reply.user_code : '';
  const verificationUri = typeof reply.verification_uri === 'string' ? reply.verification_uri : '';
  const deviceCode = typeof reply.device_code === 'string' ? reply.device_code : '';
  if (!userCode || !deviceCode) throw new PublicError('The provider did not return a device code');
  let verified: URL;
  try {
    verified = new URL(verificationUri);
  } catch {
    throw new PublicError('The provider returned no verification address');
  }
  if (verified.protocol !== 'https:') throw new PublicError('The verification address must use HTTPS');
  const session: DeviceSession = {
    userCode,
    verificationUri,
    intervalSeconds: typeof reply.interval === 'number' ? reply.interval : 5,
    state: 'waiting',
    async poll() {
      if (session.state !== 'waiting') return session.state;
      const answer = await post(endpoints.tokenUrl, {
        client_id: clientId,
        device_code: deviceCode,
        grant_type: DEVICE_GRANT,
      });
      if (typeof answer.access_token === 'string') {
        session.token = answer.access_token;
        session.state = 'approved';
      } else if (answer.error === 'authorization_pending') {
        session.state = 'waiting';
      } else if (answer.error === 'slow_down') {
        session.intervalSeconds += SLOW_DOWN_STEP_SECONDS;
        session.state = 'waiting';
      } else if (answer.error === 'access_denied') {
        session.state = 'denied';
      } else if (answer.error === 'expired_token') {
        session.state = 'expired';
      } else {
        throw new PublicError('The provider returned an unexpected device login answer');
      }
      return session.state;
    },
  };
  return session;
}

// Spec file 00 (AUD-00-081-C): OAuth browser launch. A fresh state ties the return to this sign-in.
export function buildOAuthStart(config: { authorizeUrl: string; clientId: string; redirectUri: string }): {
  url: string;
  state: string;
} {
  let authorize: URL;
  try {
    authorize = new URL(config.authorizeUrl);
  } catch {
    throw new PublicError('The authorization address is not a valid URL');
  }
  const loopback = authorize.hostname === '127.0.0.1' || authorize.hostname === 'localhost';
  if (authorize.protocol !== 'https:' && !(authorize.protocol === 'http:' && loopback)) {
    throw new PublicError('The authorization address must use HTTPS');
  }
  const state = randomBytes(32).toString('hex');
  authorize.searchParams.set('response_type', 'code');
  authorize.searchParams.set('client_id', config.clientId);
  authorize.searchParams.set('redirect_uri', config.redirectUri);
  authorize.searchParams.set('state', state);
  return { url: authorize.toString(), state };
}

// The browser opener is injected. When it fails, the address is returned so the user can copy it.
export async function launchSignIn(
  url: string,
  open: (url: string) => Promise<void>,
): Promise<{ launched: true; url: string } | { launched: false; copyUrl: string }> {
  try {
    await open(url);
    return { launched: true, url };
  } catch {
    return { launched: false, copyUrl: url };
  }
}
