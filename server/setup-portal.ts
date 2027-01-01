// Spec file 01, row 9: headless setup portal response policy. Pure; the listener calls this per request.
import { checkLocalRequest, SETUP_PORTAL_BODY_LIMIT } from './local-request-guard';

export const SETUP_HEADER = 'x-agentdesk-setup';
export const SETUP_PORTAL_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

export type PortalInput = {
  host: string;
  allowedHosts: readonly string[];
  origin?: string;
  fetchSite?: string;
  method: string;
  setupHeader?: string;
  portalToken: string;
  contentLength: number;
};

export function setupPortalResponse(input: PortalInput): { status: number; headers: Record<string, string> } {
  const headers = { 'Content-Security-Policy': SETUP_PORTAL_CSP };
  const guard = checkLocalRequest({
    host: input.host,
    allowedHosts: input.allowedHosts,
    allowedOrigins: [`http://${input.host}`],
    method: input.method,
    origin: input.origin,
    fetchSite: input.fetchSite,
    token: input.setupHeader,
    expectedToken: input.portalToken,
    contentLength: input.contentLength,
    bodyLimit: SETUP_PORTAL_BODY_LIMIT,
  });
  if (!guard.ok) {
    const status = guard.reason === 'token' ? 401 : guard.status;
    return { status, headers };
  }
  return { status: 200, headers };
}
