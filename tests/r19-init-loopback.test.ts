import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// The verification child must listen on loopback only. Its default bind is all interfaces, so the
// init script has to set AGENTDESK_BIND_HOST for the server it starts (PR 4 review point).
it('init.sh binds the verification server to loopback', () => {
  const script = readFileSync('scripts/r19-21/init.sh', 'utf8');
  const launch = script.split('\n').filter((line) => line.includes('server/index.ts'));
  expect(launch.length).toBeGreaterThan(0);
  expect(launch.every((line) => line.includes('AGENTDESK_BIND_HOST=127.0.0.1'))).toBe(true);
});
