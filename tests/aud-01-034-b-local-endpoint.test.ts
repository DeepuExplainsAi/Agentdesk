import { describe, it, expect } from 'vitest';
import { localEndpoint, socketDirModeOk } from '../server/local-endpoint';

const UUID = '3f2b8c1e-9a4d-4e7b-8c2a-5d6e7f8a9b0c';

// Spec file 01 row 034: Named Pipe UUIDs on Windows; owner-locked 0700 Unix sockets within the OS path cap.
describe('AUD-01-034-B local IPC endpoint', () => {
  it('builds a named pipe from a persistent UUID on Windows', () => {
    expect(localEndpoint({ platform: 'win32', uuid: UUID, dir: 'C:\\unused' })).toBe(
      `\\\\.\\pipe\\agentdesk-${UUID}`,
    );
  });

  it('builds a socket path inside the directory on POSIX', () => {
    expect(localEndpoint({ platform: 'linux', uuid: UUID, dir: '/tmp/ad' })).toBe(`/tmp/ad/${UUID}.sock`);
  });

  it('refuses a socket path over the Linux cap', () => {
    const dir = '/x'.repeat(40);
    expect(() => localEndpoint({ platform: 'linux', uuid: UUID, dir })).toThrow(/path/);
  });

  it('refuses a malformed UUID', () => {
    expect(() => localEndpoint({ platform: 'linux', uuid: 'not-a-uuid', dir: '/tmp/ad' })).toThrow(/UUID/);
  });

  it('accepts only the owner-only 0700 directory mode', () => {
    expect(socketDirModeOk(0o700)).toBe(true);
    expect(socketDirModeOk(0o755)).toBe(false);
  });
});
