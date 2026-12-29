import { it, expect } from 'vitest';
import { SOCKET_PATH, socketPathFits, launchReadiness } from '../server/socket-path-limits';

// AUD-04-074-A: local domain socket paths. Paths may be at most 103 characters on macOS and 107 on Linux. Spawning checks
// readiness every 200 ms up to 20000 ms. A previous driver instance gets a 2000 ms stop timeout before spawn.
it('names the socket and launch limits', () => {
  expect(SOCKET_PATH).toEqual({ macosMax: 103, linuxMax: 107, readinessPollMs: 200, readinessTimeoutMs: 20_000, stopTimeoutMs: 2_000 });
});

it('accepts a socket path up to the platform bound and rejects a longer one', () => {
  expect(socketPathFits('a'.repeat(103), 'darwin')).toBe(true);
  expect(socketPathFits('a'.repeat(104), 'darwin')).toBe(false);
  expect(socketPathFits('a'.repeat(107), 'linux')).toBe(true);
  expect(socketPathFits('a'.repeat(108), 'linux')).toBe(false);
});

it('checks readiness every 200 ms and gives up after 20000 ms', () => {
  expect(launchReadiness(0, 0)).toEqual({ check: true, giveUp: false });
  expect(launchReadiness(0, 19_800)).toEqual({ check: true, giveUp: false });
  expect(launchReadiness(0, 20_000)).toEqual({ check: false, giveUp: true });
});
