// Spec file 01, sections 1 and 8.9: deep-link router. Pure. Routes one of four kinds; refuses the rest.
export const DEEP_LINK_SCHEME = 'agentdesk:';
const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,79}$/;

export type DeepLink =
  | { kind: 'invite'; token: string }
  | { kind: 'marketplace'; itemKind: 'agent' | 'skill'; id: string }
  | { kind: 'extension'; code: string }
  | { kind: 'oauth'; state: string; code: string };

export function routeDeepLink(raw: string): DeepLink {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Invalid deep link');
  }
  if (url.protocol !== DEEP_LINK_SCHEME) throw new Error('Deep link has an unsupported scheme');
  const parts = [url.host, ...url.pathname.split('/').filter(Boolean)];
  const [head, ...rest] = parts;
  if (head === 'invite' && rest.length === 1) {
    if (!/^[A-Za-z0-9_-]{64}$/.test(rest[0])) throw new Error('Invalid invite token');
    return { kind: 'invite', token: rest[0] };
  }
  if (head === 'marketplace' && rest.length === 2) {
    const [itemKind, id] = rest;
    if ((itemKind !== 'agent' && itemKind !== 'skill') || !SAFE_ID.test(id)) throw new Error('Invalid marketplace link');
    return { kind: 'marketplace', itemKind, id };
  }
  if (head === 'extension' && rest.length === 2 && rest[0] === 'handoff') {
    if (!/^[A-Za-z0-9]{6,64}$/.test(rest[1])) throw new Error('Invalid extension code');
    return { kind: 'extension', code: rest[1] };
  }
  if (head === 'oauth' && rest.length === 1 && rest[0] === 'callback') {
    const state = url.searchParams.get('state') ?? '';
    const code = url.searchParams.get('code') ?? '';
    if (!state || !code) throw new Error('Invalid OAuth callback');
    return { kind: 'oauth', state, code };
  }
  if (head === 'invite' || head === 'marketplace' || head === 'extension' || head === 'oauth')
    throw new Error('Invalid deep link path');
  throw new Error('Unknown deep link');
}

/** Routes every agentdesk: argument. Arguments without the scheme are ignored; scheme arguments that fail are counted as refused. */
export function deepLinksFromArgv(argv: readonly string[]): { links: DeepLink[]; refused: number } {
  const links: DeepLink[] = [];
  let refused = 0;
  for (const arg of argv) {
    if (!arg.toLowerCase().startsWith(DEEP_LINK_SCHEME)) continue;
    try {
      links.push(routeDeepLink(arg));
    } catch {
      refused += 1;
    }
  }
  return { links, refused };
}

/** Holds the latest accepted link until the window takes it. A newer accepted link replaces the held one. */
export class DeepLinkHolder {
  private held: DeepLink | undefined;

  /** Throws on a refused address and keeps the link already held. */
  accept(raw: string): void {
    this.holdLink(routeDeepLink(raw));
  }

  holdLink(link: DeepLink): void {
    this.held = link;
  }

  take(): DeepLink | undefined {
    const link = this.held;
    this.held = undefined;
    return link;
  }
}
