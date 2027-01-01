// AUD-04-045-A: a binary whose version check times out is remembered in memory, and later probes skip it without
// spawning. Other failures do not mark the binary. The managed launch that replaces it is the next row (AUD-04-044).
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { HungBinaries, probeUnlessHung, HUNG_BINARY_MESSAGE } from '../server/hung-binaries';
import { PublicError } from '../server/public-error';

describe('hung binary guard', () => {
  it('a timed-out version check marks the binary, and the next probe is skipped without running', async () => {
    const hung = new HungBinaries();
    let runs = 0;
    const first = await probeUnlessHung(hung, '/usr/bin/tool', async () => {
      runs += 1;
      throw new PublicError(HUNG_BINARY_MESSAGE);
    });
    expect(first.kind).toBe('failed');
    const second = await probeUnlessHung(hung, '/usr/bin/tool', async () => {
      runs += 1;
      return '1.0';
    });
    expect(second.kind).toBe('skipped');
    expect(runs).toBe(1);
  });

  it('a failure that is not a timeout does not mark the binary', async () => {
    const hung = new HungBinaries();
    await probeUnlessHung(hung, '/usr/bin/tool', async () => {
      throw new PublicError('Command not installed');
    });
    const again = await probeUnlessHung(hung, '/usr/bin/tool', async () => '1.0');
    expect(again).toEqual({ kind: 'done', value: '1.0' });
  });

  it('a successful probe returns its value and does not mark the binary', async () => {
    const hung = new HungBinaries();
    const ok = await probeUnlessHung(hung, '/usr/bin/tool', async () => 'v2');
    expect(ok).toEqual({ kind: 'done', value: 'v2' });
    expect(hung.isHung('/usr/bin/tool')).toBe(false);
  });

  it('marking one binary does not skip another', async () => {
    const hung = new HungBinaries();
    hung.mark('/usr/bin/slow');
    const other = await probeUnlessHung(hung, '/usr/bin/fast', async () => 'ok');
    expect(other.kind).toBe('done');
  });

  it('clear() lets a binary be probed again', async () => {
    const hung = new HungBinaries();
    hung.mark('/usr/bin/tool');
    hung.clear('/usr/bin/tool');
    const again = await probeUnlessHung(hung, '/usr/bin/tool', async () => 'ok');
    expect(again.kind).toBe('done');
  });

  it('the adapter inspect handler routes its version check through the guard', () => {
    const source = readFileSync(join(process.cwd(), 'server', 'adapters.ts'), 'utf8');
    expect(source).toContain("probeUnlessHung(hungBinaries, d.command, () => inspectCommand(d, ['--version']))");
  });
});
