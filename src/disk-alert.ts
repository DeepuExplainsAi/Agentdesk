// Spec file 04 (AUD-04-024-C): the disk alert banner state. A storage_full response from a command sets the
// banner text; the user dismisses it.
import { createSignal } from 'solid-js';

export const [diskAlert, setDiskAlert] = createSignal<string | null>(null);

/** The banner text for a command response, or null when the response is not a disk-full response. */
export function diskAlertFor(body: { code?: unknown; error?: unknown } | null | undefined): string | null {
  if (body?.code !== 'storage_full') return null;
  return String(body.error || 'The disk is full; nothing was saved');
}

export function noteDiskAlert(body: { code?: unknown; error?: unknown } | null | undefined): void {
  const text = diskAlertFor(body);
  if (text) setDiskAlert(text);
}
