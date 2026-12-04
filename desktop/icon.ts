import { deflateSync } from 'node:zlib';
/** Original procedural hollow-square mark; no downloaded/default runtime branding. */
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
  const data = Buffer.alloc(size * (1 + size * 4));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * (1 + size * 4) + 1 + x * 4;
      const outer = x >= size * 0.18 && x < size * 0.82 && y >= size * 0.18 && y < size * 0.82,
        inner = x >= size * 0.38 && x < size * 0.62 && y >= size * 0.38 && y < size * 0.62;
      data[i] = data[i + 1] = data[i + 2] = outer && !inner ? 220 : 0;
      data[i + 3] = outer && !inner ? 255 : 0;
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
