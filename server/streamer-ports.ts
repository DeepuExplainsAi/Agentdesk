// Spec file 01, section 6.1 row 3: streamer port family. Pure.
export const STREAMER_BASE_FIRST = 47989;
export const STREAMER_BASE_STEP = 32;
export const STREAMER_BASE_LAST = 65514;
export const STREAMER_UDP_PORTS: number[] = Array.from({ length: 32 }, (_, i) => 40000 + i);

export function streamerBasePorts(): number[] {
  const out: number[] = [];
  for (let p = STREAMER_BASE_FIRST; p <= STREAMER_BASE_LAST; p += STREAMER_BASE_STEP) out.push(p);
  return out;
}

export function pickStreamerBasePort(busy: ReadonlySet<number>): number | null {
  return streamerBasePorts().find((p) => !busy.has(p)) ?? null;
}
