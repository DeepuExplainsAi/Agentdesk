import { describe, it, expect } from 'vitest';
import { SerialWriter } from '../server/serialized-writer';

// Spec file 03 row 096: browser host state and taught steps use serialized single-permit disk writes.
describe('AUD-03-096-B serialized single-permit writer', () => {
  it('never runs two writes at once and keeps call order', async () => {
    const w = new SerialWriter();
    let active = 0;
    let maxActive = 0;
    const order: number[] = [];
    const job = (n: number, ms: number) =>
      w.run(async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, ms));
        order.push(n);
        active -= 1;
        return n;
      });
    const results = await Promise.all([job(1, 15), job(2, 1), job(3, 5)]);
    expect(results).toEqual([1, 2, 3]);
    expect(maxActive).toBe(1);
    expect(order).toEqual([1, 2, 3]);
  });

  it('rejects only the failing write and still runs the next one', async () => {
    const w = new SerialWriter();
    const bad = w.run(async () => {
      throw new Error('disk full');
    });
    const good = w.run(async () => 'saved');
    await expect(bad).rejects.toThrow('disk full');
    await expect(good).resolves.toBe('saved');
  });
});
