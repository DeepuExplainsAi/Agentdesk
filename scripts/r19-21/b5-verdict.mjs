// Batch 24n B5 verdict. A measurement that did not complete is a failed check, never NOT REPRODUCED.
export function b5Verdict(before, after) {
  if (!before?.ok || !after?.ok) return { label: 'MEASUREMENT FAILED', exitCode: 2 };
  const grew = after.textareaHeightPx > before.textareaHeightPx;
  const moved = after.contextLineTopPx !== before.contextLineTopPx;
  return { label: grew || moved ? 'REPRODUCED' : 'NOT REPRODUCED', exitCode: 0 };
}
