import { it, expect } from 'vitest';
import { createAlert, observeAlert, ALERT } from '../server/machine-alert';

// AUD-01-116-A: a sustained machine alert. Five consecutive readings above the threshold fire it. It clears only when a
// reading falls more than 5 points below the threshold (hysteresis). A repeat fire is suppressed for 24 hours.
const H = 3_600_000;
function feed(state: ReturnType<typeof createAlert>, values: number[], threshold: number, startAt: number) {
  let s = state;
  const fires: boolean[] = [];
  values.forEach((v, i) => {
    const r = observeAlert(s, { value: v, threshold, now: startAt + i * 60_000 });
    s = r.state;
    fires.push(r.fire);
  });
  return { state: s, fires };
}

it('the sustained reading count is 5 and repeat suppression is 24 hours', () => {
  expect(ALERT.sustainedReadings).toBe(5);
  expect(ALERT.repeatSuppressMs).toBe(24 * H);
});

it('four readings above the threshold do not fire; the fifth does', () => {
  const { fires } = feed(createAlert(), [90, 90, 90, 90, 90], 80, 0);
  expect(fires).toEqual([false, false, false, false, true]);
});

it('a reading at or below the threshold resets the count', () => {
  const { fires } = feed(createAlert(), [90, 90, 90, 70, 90, 90, 90, 90], 80, 0);
  expect(fires.some(Boolean)).toBe(false);
});

it('readings between the threshold minus 5 and the threshold do not clear the alert', () => {
  let { state } = feed(createAlert(), [90, 90, 90, 90, 90], 80, 0);
  ({ state } = feed(state, [78, 79, 80], 80, 6 * 60_000));
  expect(state.active).toBe(true);
  ({ state } = feed(state, [74], 80, 9 * 60_000));
  expect(state.active).toBe(false);
});

it('a repeat fire within 24 hours is suppressed; after 24 hours it fires again', () => {
  let { state } = feed(createAlert(), [90, 90, 90, 90, 90], 80, 0);
  ({ state } = feed(state, [70], 80, 6 * 60_000));
  const soon = feed(state, [90, 90, 90, 90, 90], 80, 2 * H);
  expect(soon.fires.some(Boolean)).toBe(false);
  let s2 = soon.state;
  ({ state: s2 } = feed(s2, [70], 80, 2 * H + 6 * 60_000));
  const later = feed(s2, [90, 90, 90, 90, 90], 80, 25 * H);
  expect(later.fires[4]).toBe(true);
});
