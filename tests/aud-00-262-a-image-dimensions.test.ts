import { it, expect } from 'vitest';
import { imageDimensions } from '../server/image-dimensions';

// Spec file 00 row 262 (AUD-00-262): the attachment pipeline sizes images. Dimensions come from the header bytes of
// PNG, GIF, JPEG and WebP (VP8X). Anything else, or a truncated header, has no dimensions.
const be32 = (n: number) => Buffer.from([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const le16 = (n: number) => Buffer.from([n & 255, (n >>> 8) & 255]);
const le24 = (n: number) => Buffer.from([n & 255, (n >>> 8) & 255, (n >>> 16) & 255]);

it('reads PNG dimensions from the IHDR chunk', () => {
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    be32(13),
    Buffer.from('IHDR'),
    be32(640),
    be32(480),
    Buffer.alloc(5),
  ]);
  expect(imageDimensions(png)).toEqual({ type: 'png', width: 640, height: 480 });
});

it('reads GIF dimensions from the logical screen', () => {
  const gif = Buffer.concat([Buffer.from('GIF89a'), le16(320), le16(200), Buffer.alloc(3)]);
  expect(imageDimensions(gif)).toEqual({ type: 'gif', width: 320, height: 200 });
});

it('reads JPEG dimensions from the start-of-frame marker after an APP0 segment', () => {
  const jpeg = Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    Buffer.from([0xff, 0xe0, 0x00, 0x10]),
    Buffer.alloc(14),
    Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0xc8, 0x01, 0x2c]),
  ]);
  expect(imageDimensions(jpeg)).toEqual({ type: 'jpeg', width: 300, height: 200 });
});

it('reads WebP extended (VP8X) canvas size', () => {
  const webp = Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.alloc(4),
    Buffer.from('WEBP'),
    Buffer.from('VP8X'),
    Buffer.from([10, 0, 0, 0]),
    Buffer.alloc(4),
    le24(799),
    le24(599),
  ]);
  expect(imageDimensions(webp)).toEqual({ type: 'webp', width: 800, height: 600 });
});

it('returns nothing for an unknown or truncated file', () => {
  expect(imageDimensions(Buffer.from('plain text file'))).toBeNull();
  expect(imageDimensions(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
});
