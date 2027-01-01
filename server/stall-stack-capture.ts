// Spec file 01 row 6 (AUD-01-059-A): stall stack capture plan. Five samples spaced 1,000 ms apart; each keeps the first 40
// frames plus a heap reading; a sample past the 2,000 ms step timeout is recorded as timed out and the capture continues.
// Sampling and sleeping are injected. The debugger attach that supplies real frames is the live part (open on the parent).
export const STACK_CAPTURE = { samples: 5, spacingMs: 1000, framesPerSample: 40, stepTimeoutMs: 2000 } as const;

export type StackSample = { timedOut: boolean; frames: string[]; heapUsedBytes: number | null };

export function trimFrames(frames: string[]): string[] {
  return frames.slice(0, STACK_CAPTURE.framesPerSample);
}

export async function runStackCapture(deps: {
  sleep: (ms: number) => Promise<void>;
  sample: () => Promise<{ frames: string[]; heapUsedBytes: number }>;
}): Promise<{ samples: StackSample[] }> {
  const samples: StackSample[] = [];
  for (let i = 0; i < STACK_CAPTURE.samples; i++) {
    await deps.sleep(STACK_CAPTURE.spacingMs);
    samples.push(await withStepTimeout(deps.sample()));
  }
  return { samples };
}

async function withStepTimeout(p: Promise<{ frames: string[]; heapUsedBytes: number }>): Promise<StackSample> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), STACK_CAPTURE.stepTimeoutMs);
  });
  try {
    const got = await Promise.race([p, timeout]);
    if (got === 'timeout') return { timedOut: true, frames: [], heapUsedBytes: null };
    return { timedOut: false, frames: trimFrames(got.frames), heapUsedBytes: got.heapUsedBytes };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
