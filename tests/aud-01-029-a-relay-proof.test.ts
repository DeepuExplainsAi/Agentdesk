import { describe, it, expect } from 'vitest';
import { RELAY_LIMITS, stripHopByHopHeaders, FAILED_DOMAIN_LIMIT } from '../server/loopback-relay';
import { SOCKS5_HANDSHAKE_MS } from '../server/socks5-handshake';
import { relaySocketAllowed, proxyAuthRetryAllowed, RELAY_MAX_SOCKETS, PROXY_AUTH_RETRY_CAP } from '../server/relay-limits';

// Spec file 01 row 029: 256 connections; 64 KiB header read; 30 s header deadline; 20 s SOCKS5 handshake; hop-by-hop
// header removal; 8 proxy auth retry answers; 64 failed domains remembered.
describe('AUD-01-029-A loopback HTTP/SOCKS5 relay proof', () => {
  it('caps connections at 256 and header reads at 64 KiB with a 30 s header deadline', () => {
    expect(RELAY_LIMITS).toEqual({ maxConnections: 256, maxHeaderBytes: 65536, headerDeadlineMs: 30000 });
    expect(RELAY_MAX_SOCKETS).toBe(256);
    expect(relaySocketAllowed(255)).toBe(true);
    expect(relaySocketAllowed(256)).toBe(false);
  });

  it('allows a 20 s SOCKS5 upstream handshake', () => {
    expect(SOCKS5_HANDSHAKE_MS).toBe(20000);
  });

  it('removes hop-by-hop headers', () => {
    const out = stripHopByHopHeaders({ Connection: 'keep-alive', 'Proxy-Connection': 'x', 'Content-Type': 'text/plain' });
    expect(out).not.toHaveProperty('Connection');
    expect(out).not.toHaveProperty('Proxy-Connection');
    expect(out['Content-Type']).toBe('text/plain');
  });

  it('answers at most 8 proxy auth challenges and remembers 64 failed domains', () => {
    expect(PROXY_AUTH_RETRY_CAP).toBe(8);
    expect(proxyAuthRetryAllowed(7)).toBe(true);
    expect(proxyAuthRetryAllowed(8)).toBe(false);
    expect(FAILED_DOMAIN_LIMIT).toBe(64);
  });
});
