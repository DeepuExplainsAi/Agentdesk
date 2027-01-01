import { it, expect } from 'vitest';
import { tmpdir } from 'node:os';
import { cpuPercentBetween, sampleMachine, type CpuTicks } from '../server/machine-sampler';

// AUD-00-275-A: the machine sampler reads host CPU, RAM and disk utilization as percentages.
// CPU is the busy share of ticks between two snapshots. RAM is used memory. Disk is used space on a path.
it('cpu percent is the busy share of the ticks between two snapshots', () => {
  const a: CpuTicks = { idle: 1000, total: 2000 };
  const b: CpuTicks = { idle: 1100, total: 2400 };
  // 400 ticks elapsed, 100 idle, so 300 busy: 75%.
  expect(cpuPercentBetween(a, b)).toBe(75);
});

it('no elapsed ticks gives zero percent, not NaN', () => {
  const a: CpuTicks = { idle: 5, total: 10 };
  expect(cpuPercentBetween(a, a)).toBe(0);
});

it('a real sample reports RAM and disk percentages between 0 and 100', () => {
  const s = sampleMachine(tmpdir());
  expect(s.ramPercent).toBeGreaterThanOrEqual(0);
  expect(s.ramPercent).toBeLessThanOrEqual(100);
  expect(s.diskPercent).toBeGreaterThanOrEqual(0);
  expect(s.diskPercent).toBeLessThanOrEqual(100);
  expect(typeof s.at).toBe('number');
});
