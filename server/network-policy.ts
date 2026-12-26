import { PublicError } from './public-error';
import { recordOutbound } from './audit';

function hostOf(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}
import { lookup } from 'node:dns/promises';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Agent, fetch as request } from 'undici';
// Only globally routed unicast destinations; IPv6 defaults to global-unicast space.
const blocked = new BlockList();
for (const [ip, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  blocked.addSubnet(ip, prefix, 'ipv4');
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
const blockedV6 = new BlockList();
for (const [ip, prefix] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const)
  blockedV6.addSubnet(ip, prefix, 'ipv6');
export function isPublicAddress(address: string) {
  const family = isIP(address);
  return family === 4
    ? !blocked.check(address, 'ipv4')
    : family === 6 && globalV6.check(address, 'ipv6') && !blockedV6.check(address, 'ipv6');
}
export async function resolvePublicUrl(value: string, resolver = lookup, allowQuery = false) {
  const url = new URL(value);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.hash ||
    (!allowQuery && url.search)
  )
    throw new PublicError('Use a public HTTP(S) endpoint without credentials, query or fragment');
  let timer: ReturnType<typeof setTimeout> | undefined;
  let addresses: { address: string; family: number }[];
  try {
    addresses = isIP(host)
      ? [{ address: host, family: isIP(host) }]
      : await Promise.race([
          resolver(host, { all: true, verbatim: true }),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new PublicError('DNS lookup timed out')), 5000);
            timer.unref();
          }),
        ]);
  } finally {
    clearTimeout(timer);
  }
  if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address)))
    throw new PublicError('Private and reserved network destinations are blocked');
  return { url, addresses };
}
/** The model-list validator consumes the same bounded contract for either transport. */
export interface ModelListResponse {
  status: number;
  headers: { get(name: string): string | null };
  readText(limit: number): Promise<string>;
}
export async function modelListFetch(url: string, init: RequestInit): Promise<ModelListResponse> {
  const response = await customProviderFetch(url, init);
  return {
    status: response.status,
    headers: response.headers,
    async readText(limit) {
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Empty response');
      const decoder = new TextDecoder();
      let text = '',
        bytes = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > limit) throw new Error('Response too large');
          text += decoder.decode(value, { stream: true });
        }
        return text + decoder.decode();
      } finally {
        await reader.cancel().catch(() => {});
      }
    },
  };
}

/** Local fixtures/services require a host-controlled opt-in, never a request parameter. */
export async function customProviderFetch(
  url: string,
  init: RequestInit = {},
  beforeDispatch?: () => void,
): Promise<Response> {
  const method = init.method || 'GET';
  if (process.env.AGENTDESK_ALLOW_LOCAL_PROVIDERS === '1') {
    beforeDispatch?.();
    recordOutbound({ host: hostOf(url), method, decision: 'allowed' });
    return fetch(url, { ...init, redirect: 'error' });
  }
  if (new URL(url).protocol !== 'https:') {
    recordOutbound({ host: hostOf(url), method, decision: 'denied' });
    throw new PublicError('Custom providers require HTTPS. Local HTTP requires a host opt-in.');
  }
  return publicFetch(url, init, false, beforeDispatch);
}
export async function publicFetch(
  url: string,
  init: RequestInit = {},
  allowQuery = false,
  beforeDispatch?: () => void,
): Promise<Response> {
  const method = init.method || 'GET';
  let target: Awaited<ReturnType<typeof resolvePublicUrl>>;
  try {
    target = await resolvePublicUrl(url, lookup, allowQuery);
  } catch (error) {
    recordOutbound({ host: hostOf(url), method, decision: 'denied' });
    throw error;
  }
  beforeDispatch?.();
  recordOutbound({ host: hostOf(url), method, decision: 'allowed' });
  const chosen = target.addresses[0];
  const agent = new Agent({
    headersTimeout: 15000,
    bodyTimeout: 15000,
    connect: {
      timeout: 8000,
      lookup: pinnedLookup(chosen),
    },
  });
  try {
    const response = await request(target.url, {
      ...init,
      redirect: 'error',
      dispatcher: agent,
    } as Parameters<typeof request>[1]);
    // Agent.close waits for an active body to drain without terminating it.
    void agent.close().catch(() => {});
    return response as unknown as Response;
  } catch {
    await agent.destroy();
    throw new PublicError('Could not reach public provider endpoint');
  }
}

export function pinnedLookup(chosen: { address: string; family: number }): LookupFunction {
  return (_hostname, options, callback) => {
    if (options.all) callback(null, [chosen]);
    else callback(null, chosen.address, chosen.family);
  };
}
