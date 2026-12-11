import type { EventEmitter } from 'node:events';

type Req = { on(event: 'close', fn: () => void): unknown };
type Res = {
  writeHead(status: number, headers: Record<string, string>): unknown;
  write(chunk: string): unknown;
  end(): unknown;
};

/**
 * The /api/events stream. Real changes go out as `event: change`; the keep-alive goes out as
 * `event: ping`, which the client does not listen for, so an idle connection never refetches.
 * Every event revalidates the session through `resolve`; a dead session ends the stream.
 */
export function openEventStream(
  req: Req,
  res: Res,
  deps: { events: EventEmitter; resolve: () => unknown; keepAliveMs?: number },
) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    Connection: 'keep-alive',
    'Cache-Control': 'no-cache',
    'X-Accel-Buffering': 'no',
  });
  res.write('event: ready\ndata: {}\n\n');
  // No protected payloads in SSE. Every event/heartbeat revalidates session and grants.
  const send = (event: string) => {
    if (!deps.resolve()) {
      res.end();
      return;
    }
    res.write(`event: ${event}\ndata: {}\n\n`);
  };
  const onChange = () => send('change');
  deps.events.on('change', onChange);
  const timer = setInterval(() => send('ping'), deps.keepAliveMs ?? 20000);
  req.on('close', () => {
    clearInterval(timer);
    deps.events.off('change', onChange);
  });
}
