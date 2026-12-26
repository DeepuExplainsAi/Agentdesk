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
