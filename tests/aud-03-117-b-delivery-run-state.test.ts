import { it, expect } from 'vitest';
import { runStateForDelivery } from '../server/routine-run-status';

// Spec file 03 row 256 (AUD-03-117-B): a routine run follows the state of the delivery it enqueued.
// Delivery states the runtime writes map onto the run status set; states with no run meaning map to null.

it('maps queued and in-flight deliveries to queued and running', () => {
  expect(runStateForDelivery('queued')).toBe('queued');
  expect(runStateForDelivery('running')).toBe('running');
  expect(runStateForDelivery('working')).toBe('running');
  expect(runStateForDelivery('streaming')).toBe('running');
});

it('maps a complete delivery to succeeded and an error delivery to failed', () => {
  expect(runStateForDelivery('complete')).toBe('succeeded');
  expect(runStateForDelivery('error')).toBe('failed');
});

it('maps stopped and cancelled deliveries to cancelled', () => {
  expect(runStateForDelivery('stopped')).toBe('cancelled');
  expect(runStateForDelivery('cancelled')).toBe('cancelled');
});

it('leaves held, skipped, idle and unknown delivery states unmapped', () => {
  expect(runStateForDelivery('held')).toBeNull();
  expect(runStateForDelivery('skipped')).toBeNull();
  expect(runStateForDelivery('idle')).toBeNull();
  expect(runStateForDelivery('nonsense')).toBeNull();
});
