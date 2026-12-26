// Spec file 01, section 6 (line 188) and row 9: request checks shared by local HTTP listeners. Pure.
import { randomBytes, timingSafeEqual } from 'node:crypto';

export const SETUP_PORTAL_BODY_LIMIT = 4096;
export const AUTOMATION_BODY_LIMIT = 32 * 1024;
const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export type GuardInput = {
  host: string;
  allowedHosts: readonly string[];
  allowedOrigins: readonly string[];
  method: string;
  origin?: string;
  fetchSite?: string;
  token?: string;
  expectedToken: string;
  contentLength: number;
  bodyLimit: number;
  forbidOrigin?: boolean;
};

export type GuardResult = { ok: true } | { ok: false; status: number; reason: 'host' | 'origin' | 'fetch-site' | 'token' | 'body' };

function sameSecret(given: string | undefined, expected: string): boolean {
  if (typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function checkLocalRequest(input: GuardInput): GuardResult {
  if (!input.allowedHosts.includes(input.host)) return { ok: false, status: 421, reason: 'host' };
  if (input.forbidOrigin && input.origin !== undefined) return { ok: false, status: 403, reason: 'origin' };
  if (UNSAFE.has(input.method.toUpperCase())) {
    if (input.origin !== undefined && !input.allowedOrigins.includes(input.origin))
      return { ok: false, status: 403, reason: 'origin' };
    if (input.fetchSite !== undefined && input.fetchSite !== 'same-origin' && input.fetchSite !== 'none')
      return { ok: false, status: 403, reason: 'fetch-site' };
  }
  if (!sameSecret(input.token, input.expectedToken)) return { ok: false, status: 401, reason: 'token' };
  if (input.contentLength > input.bodyLimit) return { ok: false, status: 413, reason: 'body' };
  return { ok: true };
}

/** A 32-byte random URL-safe bearer token (43 characters, no padding). */
export function newBearerToken(): string {
  return randomBytes(32).toString('base64url');
}
