// Spec file 03 row 085 (AUD-03-085-C): the connector pipe client. One newline-delimited JSON request goes to a connector pipe,
// one reply line comes back. The caller supplies the deadline; the spec gives no value for pipe calls.
import { connect } from 'node:net';

export const CONNECTOR_REPLY_MAX_BYTES = 65536;

export function requestConnectorPipe(path: string, request: unknown, deadlineMs: number): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const socket = connect(path);
    let buffer = '';
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      fn();
    };
    const timer = setTimeout(
      () => finish(() => reject(new Error(`Connector pipe did not reply within ${deadlineMs} ms`))),
      deadlineMs,
    );
    socket.setEncoding('utf8');
    socket.on('connect', () => socket.write(JSON.stringify(request) + '\n'));
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      if (Buffer.byteLength(buffer, 'utf8') > CONNECTOR_REPLY_MAX_BYTES)
        return finish(() => reject(new Error('Connector pipe reply is too large')));
      const nl = buffer.indexOf('\n');
      if (nl < 0) return;
      const line = buffer.slice(0, nl);
      finish(() => {
        try {
          resolve(JSON.parse(line));
        } catch {
          reject(new Error('Connector pipe reply is not JSON'));
        }
      });
    });
    socket.on('error', (err) => finish(() => reject(err)));
    socket.on('close', () => finish(() => reject(new Error('Connector pipe closed before replying'))));
  });
}
