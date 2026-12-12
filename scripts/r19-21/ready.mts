// Helpers for scripts/r19-21/init.sh: a free port chosen at run time, and readiness that counts only
// the child's own ready line for that port. CLI: `free-port` prints a port; `child-ready <log> <port>`
// exits 0 only when the log holds that child's ready line.
import { createServer } from 'node:net';
import { readFileSync } from 'node:fs';

export function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });
}

export function childReady(logText: string, port: number): boolean {
  return logText.split('\n').some((line) => {
    try {
      const event = JSON.parse(line);
      return event?.event === 'ready' && event?.port === port;
    } catch {
      return false;
    }
  });
}

if (process.argv[1]?.endsWith('ready.mts')) {
  const [command, log, port] = process.argv.slice(2);
  if (command === 'free-port') console.log(await freePort());
  else if (command === 'child-ready')
    process.exit(childReady(readFileSync(log, 'utf8'), Number(port)) ? 0 : 1);
  else process.exit(2);
}
