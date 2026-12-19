import { it, expect } from 'vitest';
import { routeDeepLink, DEEP_LINK_SCHEME } from '../server/deep-link-router';

// Spec file 01, sections 1 and 8.9: an app deep link is routed to one of four kinds: invite, marketplace, extension
// handoff, OAuth callback. The spec names the kinds but not the URL shapes. Decision (task_plan.md): the scheme is
// the app scheme constant below; paths are fixed; anything else is refused.
it('uses the app scheme constant', () => {
  expect(DEEP_LINK_SCHEME).toBe('agentdesk:');
});

it('routes an invite link by its token', () => {
  const token = 'a'.repeat(64);
  expect(routeDeepLink(`agentdesk://invite/${token}`)).toEqual({ kind: 'invite', token });
});

it('routes a marketplace link by kind and id', () => {
  expect(routeDeepLink('agentdesk://marketplace/skill/code-review')).toEqual({
    kind: 'marketplace',
    itemKind: 'skill',
    id: 'code-review',
  });
  expect(routeDeepLink('agentdesk://marketplace/agent/helper-1')).toEqual({
    kind: 'marketplace',
    itemKind: 'agent',
    id: 'helper-1',
  });
});

it('routes an extension handoff and an OAuth callback', () => {
  expect(routeDeepLink('agentdesk://extension/handoff/ABC123')).toEqual({ kind: 'extension', code: 'ABC123' });
  expect(routeDeepLink('agentdesk://oauth/callback?state=s1&code=c1')).toEqual({
    kind: 'oauth',
    state: 's1',
    code: 'c1',
  });
});

it('refuses another scheme, an unknown path, and a path with traversal', () => {
  expect(() => routeDeepLink('https://invite/' + 'a'.repeat(64))).toThrow(/scheme/i);
  expect(() => routeDeepLink('agentdesk://unknown/thing')).toThrow(/unknown/i);
  expect(() => routeDeepLink('agentdesk://marketplace/skill/..%2Fetc')).toThrow(/invalid/i);
  expect(() => routeDeepLink('agentdesk://invite/short')).toThrow(/invalid/i);
});
