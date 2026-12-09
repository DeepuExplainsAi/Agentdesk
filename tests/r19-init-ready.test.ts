import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { freePort, childReady } from '../scripts/r19-21/ready.mts';

// The init script must not reuse a fixed port, and must accept only its own child's ready line.
// Any other server answering on the port (a stale one, for example) must not count as ready.
it('init.sh chooses a free port at run time and waits for the child ready line', () => {
  const script = readFileSync('scripts/r19-21/init.sh', 'utf8');
  expect(script).not.toMatch(/PORT="\$\{PORT:-3002\}"/);
  expect(script).toMatch(/ready\.mts free-port/);
  expect(script).toMatch(/ready\.mts child-ready/);
  expect(script).not.toMatch(/curl[^\n]*api\/session/);
});

it('a free port is not one another server holds', async () => {
  const occupied = createServer().listen(0, '127.0.0.1');
  await new Promise((r) => occupied.once('listening', r));
  const held = (occupied.address() as { port: number }).port;
  const port = await freePort();
  expect(port).toBeGreaterThan(0);
  expect(port).not.toBe(held);
  await new Promise((r) => occupied.close(r));
});

it("readiness needs this child's own ready line for this port", () => {
  expect(childReady('', 3999)).toBe(false);
  expect(childReady('{"event":"ready","port":3002}\n', 3999)).toBe(false);
  expect(childReady('some other line\n', 3999)).toBe(false);
  expect(childReady('{"event":"ready","port":3999}\n', 3999)).toBe(true);
});
