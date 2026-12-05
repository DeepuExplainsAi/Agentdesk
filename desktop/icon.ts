import { readFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
/** Original folded beacon rasterized from the identity geometry and central palette. */
export function iconPng(size = 512) {
  const crc = (b: Buffer) => {
    let n = 0xffffffff;
    for (const v of b) {
      n ^= v;
      for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    }
    return (n ^ 0xffffffff) >>> 0;
  };
  const chunk = (name: string, data: Buffer) => {
    const t = Buffer.from(name),
      length = Buffer.alloc(4),
      check = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    check.writeUInt32BE(crc(Buffer.concat([t, data])));
    return Buffer.concat([length, t, data, check]);
  };
  const tokens = readFileSync('src/tokens.css', 'utf8');
  const color = (name: string) => {
    const hex = new RegExp(name + ':\\s*#([a-f0-9]{6})').exec(tokens)?.[1];
    if (!hex) throw Error('Identity token missing');
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  };
  const base = color('--logo-surface'),
    beacon = color('--logo-beacon'),
    fold = color('--logo-fold');
  const data = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * (1 + size * 4) + 1 + x * 4;
      const u = x / size,
        v = y / size;
      const shield =
        u >= 0.14 &&
        u <= 0.86 &&
        v >= 0.12 + Math.abs(u - 0.5) * 0.5 &&
        v <= 0.88 - Math.abs(u - 0.5) * 0.5;
      const mark =
        u >= 0.31 &&
        u <= 0.69 &&
        v >= 0.22 + Math.abs(u - 0.5) * 0.7 &&
        v <= 0.7 - (u < 0.5 ? (u - 0.31) * 0.65 : (0.69 - u) * 0.65);
      const rgb = mark ? (u > 0.5 ? fold : beacon) : base;
      [data[i], data[i + 1], data[i + 2]] = rgb;
      data[i + 3] = shield ? 255 : 0;
    }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size);
  header.writeUInt32BE(size, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
