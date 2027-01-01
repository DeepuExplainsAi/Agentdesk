// Spec file 00 row 245 (AUD-00-245): WebSocket upgrade gate and watchdog for the linked phone.
// Spec values for the watchdogs come from file 04 "Watchdogs and Stall Detection": keep-alive every 25,000 ms and
// disconnect after 90,000 ms of silence.
import { timingSafeEqual } from 'node:crypto';
import type { Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';

export const PHONE_LINK_PATH = '/phone-link';
export const PHONE_LINK_KEY_HEADER = 'x-phone-link-key';
export const PHONE_KEEPALIVE_MS = 25000;
export const PHONE_SILENCE_MS = 90000;

/** Constant-time comparison of the presented key with the stored key. */
export function keyMatches(presented: string | undefined, expected: string): boolean {
  if (!presented || !expected) return false;
  const a = Buffer.from(presented, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export interface PhoneSocketOptions {
  isLinked: () => boolean;
  expectedKey: () => string;
  keepAliveMs?: number;
  silenceMs?: number;
  onMessage?: (raw: string) => void;
}

/** Attaches the phone link socket to an HTTP server. Other upgrade paths are left to other listeners. */
export function attachPhoneLinkSocket(server: Server, options: PhoneSocketOptions) {
  const keepAliveMs = options.keepAliveMs ?? PHONE_KEEPALIVE_MS;
  const silenceMs = options.silenceMs ?? PHONE_SILENCE_MS;
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket: Duplex, head: Buffer) => {
    const path = new URL(req.url || '/', 'http://localhost').pathname;
    if (path !== PHONE_LINK_PATH) return;
    const key = req.headers[PHONE_LINK_KEY_HEADER];
    const presented = Array.isArray(key) ? key[0] : key;
    if (!options.isLinked() || !keyMatches(presented, options.expectedKey())) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => watch(ws));
  });

  function watch(ws: WebSocket) {
    let lastSeen = Date.now();
    const touch = () => {
      lastSeen = Date.now();
    };
    ws.on('pong', touch);
    ws.on('message', (data) => {
      touch();
      options.onMessage?.(data.toString());
    });
    const timer = setInterval(() => {
      if (Date.now() - lastSeen > silenceMs) {
        clearInterval(timer);
        ws.terminate();
        return;
      }
      ws.ping();
    }, keepAliveMs);
    ws.on('close', () => clearInterval(timer));
  }

  return {
    close: () => new Promise<void>((resolve) => wss.close(() => resolve())),
  };
}
