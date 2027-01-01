import { it, expect } from 'vitest';
import { stripHopByHopHeaders, FailedDomainMemory, FAILED_DOMAIN_LIMIT } from '../server/loopback-relay';

// AUD-01-029-B: the relay drops hop-by-hop headers (RFC 7230 section 6.1, plus any header named in Connection) before
// forwarding, and remembers up to 64 failed target domains (oldest forgotten first) for error diagnostics.
it('removes the standard hop-by-hop headers and those named in Connection', () => {
  const out = stripHopByHopHeaders({
    Host: 'example.com',
    Connection: 'keep-alive, X-Custom',
    'Keep-Alive': 'timeout=5',
    'Proxy-Authorization': 'Basic abc',
    'Proxy-Authenticate': 'Basic',
    TE: 'trailers',
    Trailer: 'x',
    'Transfer-Encoding': 'chunked',
    Upgrade: 'h2c',
    'X-Custom': 'drop me',
    Accept: '*/*',
  });
  expect(out).toEqual({ Host: 'example.com', Accept: '*/*' });
});

it('remembers at most 64 failed domains, forgets the oldest, and does not duplicate', () => {
  expect(FAILED_DOMAIN_LIMIT).toBe(64);
  const memory = new FailedDomainMemory();
  for (let i = 0; i < 64; i++) memory.add(`d${i}.example`);
  memory.add('d0.example');
  expect(memory.list()).toHaveLength(64);
  memory.add('d64.example');
  expect(memory.list()).toHaveLength(64);
  expect(memory.has('d0.example')).toBe(true);
  expect(memory.has('d1.example')).toBe(false);
  expect(memory.has('d64.example')).toBe(true);
});
