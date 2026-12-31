// Spec file 00 row (AUD-00-275-A): host CPU, RAM and disk utilization sampler. Node os and fs only.
import { cpus, totalmem, freemem } from 'node:os';
import { statfsSync } from 'node:fs';

export type CpuTicks = { idle: number; total: number };

/** Busy share of the ticks elapsed between two snapshots, in percent. No elapsed ticks gives 0. */
export function cpuPercentBetween(a: CpuTicks, b: CpuTicks): number {
  const total = b.total - a.total;
  if (total <= 0) return 0;
  const idle = b.idle - a.idle;
  return ((total - idle) / total) * 100;
}

export function cpuTicks(): CpuTicks {
  let idle = 0;
  let total = 0;
  for (const c of cpus()) {
    const t = c.times;
    idle += t.idle;
    total += t.user + t.nice + t.sys + t.idle + t.irq;
  }
  return { idle, total };
}

/** Used disk space on the filesystem holding `path`, in percent. */
export function diskPercent(path: string): number {
  const s = statfsSync(path);
  const total = s.blocks * s.bsize;
  if (total <= 0) return 0;
  return ((total - s.bavail * s.bsize) / total) * 100;
}

export function sampleMachine(diskPath: string): { cpuTicks: CpuTicks; ramPercent: number; diskPercent: number; at: number } {
  const total = totalmem();
  return {
    cpuTicks: cpuTicks(),
    ramPercent: total > 0 ? ((total - freemem()) / total) * 100 : 0,
    diskPercent: diskPercent(diskPath),
    at: Date.now(),
  };
}
