import { createHash, randomBytes } from 'node:crypto';
import type { Delivery } from '../shared/types';

/** A host-generated execution preview, not a model-authored plan or a tool grant. */
export function taskPreview(text: string): NonNullable<Delivery['preview']> {
  return {
    revision: randomBytes(32).toString('hex'),
    fingerprint: createHash('sha256').update(text).digest('hex'),
    status: 'pending',
    task: text.slice(0, 1000),
  };
}
export function needsTaskPreview(agent: { previewTasks?: boolean }, text: string) {
  return agent.previewTasks === true && text.length >= 240;
}
export function previewPending(delivery: Delivery) {
  return (
    !!delivery.preview &&
    (delivery.preview.status !== 'approved' ||
      delivery.preview.fingerprint !== createHash('sha256').update(delivery.text).digest('hex'))
  );
}
