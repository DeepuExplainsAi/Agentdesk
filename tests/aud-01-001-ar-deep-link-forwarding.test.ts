import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { deepLinksFromArgv, DeepLinkHolder } from '../server/deep-link-router';

const INVITE = 'a'.repeat(64);

// Spec file 01, section 1 item 5 and 8.9: secondary launches forward protocol addresses over the single-instance lock.
it('takes only agentdesk links from an argument list and counts the refused ones', () => {
  const argv = [
    '/usr/bin/agentdesk',
    '--no-sandbox',
    `agentdesk://invite/${INVITE}`,
    'https://example.com/not-ours',
    'agentdesk://unknown/path',
    'agentdesk://marketplace/skill/research-helper',
  ];
  const result = deepLinksFromArgv(argv);
  expect(result.links).toEqual([
    { kind: 'invite', token: INVITE },
    { kind: 'marketplace', itemKind: 'skill', id: 'research-helper' },
  ]);
  expect(result.refused).toBe(1);
});

it('treats an empty argument list as no links and no refusals', () => {
  expect(deepLinksFromArgv([])).toEqual({ links: [], refused: 0 });
});

it('holds the latest accepted link until it is taken, then holds nothing', () => {
  const holder = new DeepLinkHolder();
  holder.accept(`agentdesk://marketplace/agent/first-agent`);
  holder.accept(`agentdesk://marketplace/agent/second-agent`);
  expect(holder.take()).toEqual({ kind: 'marketplace', itemKind: 'agent', id: 'second-agent' });
  expect(holder.take()).toBeUndefined();
});

it('refuses a bad link on accept without replacing the held one', () => {
  const holder = new DeepLinkHolder();
  holder.accept('agentdesk://marketplace/agent/keep-me');
  expect(() => holder.accept('agentdesk://invite/short')).toThrow();
  expect(holder.take()).toEqual({ kind: 'marketplace', itemKind: 'agent', id: 'keep-me' });
});

it('desktop main registers the protocol, handles open-url, and forwards second-instance argv', () => {
  const src = readFileSync('desktop/main.ts', 'utf8');
  expect(src).toContain("app.setAsDefaultProtocolClient('agentdesk')");
  expect(src).toContain("app.on('open-url'");
  expect(src).toMatch(/open-url'[\s\S]{0,200}preventDefault\(\)/);
  expect(src).toMatch(/second-instance'[\s\S]{0,300}deepLinksFromArgv\(argv\)/);
  expect(src).toContain('deepLinksFromArgv(process.argv)');
});
