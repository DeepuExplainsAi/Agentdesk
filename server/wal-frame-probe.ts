// Spec file 01 row 2 (AUD-01-055-F): the WAL frame count from the WAL file itself, with no checkpoint run.
import { existsSync, openSync, readSync, closeSync, statSync } from 'node:fs';

const WAL_HEADER_BYTES = 32;
const FRAME_HEADER_BYTES = 24;

/** Frames in a WAL file: (file size - 32-byte header) / (24-byte frame header + page size). Zero when absent. */
export function walFrameCount(walPath: string): number {
  if (!existsSync(walPath)) return 0;
  const size = statSync(walPath).size;
  if (size < WAL_HEADER_BYTES) return 0;
  const fd = openSync(walPath, 'r');
  try {
    const header = Buffer.alloc(WAL_HEADER_BYTES);
    readSync(fd, header, 0, WAL_HEADER_BYTES, 0);
    const pageSize = header.readUInt32BE(8) || 65536;
    return Math.floor((size - WAL_HEADER_BYTES) / (FRAME_HEADER_BYTES + pageSize));
  } finally {
    closeSync(fd);
  }
}
