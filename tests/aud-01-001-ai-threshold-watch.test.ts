import { it, expect } from 'vitest';
import { ThresholdWatch, WATCH_SAMPLE_MS, WATCH_READINGS, WATCH_CLEAR_MARGIN, WATCH_REPEAT_SUPPRESS_MS } from '../server/threshold-watch';

// Spec file 01, section 8.9: the resource watchdog samples every 60 s. An alert is raised after a sustained run of 5
// readings over the threshold. It clears only when the value is 5 points below the threshold (hysteresis). A repeat
// of the same alert is suppressed for 24 h.
const H = 3600000;
it('uses the spec values', () => {
  expect(WATCH_SAMPLE_MS).toBe(60000);
  expect(WATCH_READINGS).toBe(5);
  expect(WATCH_CLEAR_MARGIN).toBe(5);
  expect(WATCH_REPEAT_SUPPRESS_MS).toBe(24 * H);
});

it('raises only after 5 readings in a row over the threshold', () => {
  const w = new ThresholdWatch(90);
  for (let i = 0; i < 4; i++) expect(w.sample(95, i * 60000)).toBe('none');
  expect(w.sample(95, 4 * 60000)).toBe('raise');
});

it('a reading under the threshold restarts the run', () => {
  const w = new ThresholdWatch(90);
  for (let i = 0; i < 4; i++) w.sample(95, i);
  w.sample(80, 10);
  for (let i = 0; i < 4; i++) expect(w.sample(95, 20 + i)).toBe('none');
});

it('stays raised in the hysteresis band and clears only 5 points below the threshold', () => {
  const w = new ThresholdWatch(90);
  for (let i = 0; i < 5; i++) w.sample(95, i);
  expect(w.sample(88, 10)).toBe('none');
  expect(w.sample(85, 11)).toBe('none');
  expect(w.sample(84.9, 12)).toBe('clear');
});

it('suppresses a repeat within 24 h and raises again after it', () => {
  const w = new ThresholdWatch(90);
  for (let i = 0; i < 5; i++) w.sample(95, i);
  w.sample(80, 10);
  for (let i = 0; i < 5; i++) expect(w.sample(95, 100 + i)).toBe('none');
  w.sample(80, 200);
  const later = 24 * H + 1000;
  for (let i = 0; i < 4; i++) w.sample(95, later + i);
  expect(w.sample(95, later + 4)).toBe('raise');
});
