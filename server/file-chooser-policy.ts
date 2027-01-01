// Spec file 01 row 018: file-chooser interception decision for file inputs. Pure: the browser engine supplies the clock.
export const FILE_CHOOSER_WAIT_MS = 5000;

export type ChooserDecision = { action: 'supply' | 'wait' | 'cancel'; paths: string[] };

/** Supplies approved paths programmatically; the native picker is never raised. */
export function fileChooserDecision(input: {
  now: number;
  triggeredAt: number;
  approvedPaths: string[];
}): ChooserDecision {
  const paths = input.approvedPaths.filter((p) => p.length > 0);
  if (paths.length > 0) return { action: 'supply', paths };
  const withinLimit = input.now - input.triggeredAt < FILE_CHOOSER_WAIT_MS;
  return { action: withinLimit ? 'wait' : 'cancel', paths: [] };
}
