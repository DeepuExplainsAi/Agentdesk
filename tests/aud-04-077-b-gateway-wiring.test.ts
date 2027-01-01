// AUD-04-077-B: the messaging gateway socket uses the wire-silence rule. Every inbound frame refreshes the last-wire time;
// a 15 s check closes the socket after 90 s of silence; the check is cleared when the socket ends.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'server/messaging.ts'), 'utf8');

describe('gateway wire-silence wiring', () => {
  it('imports the gateway watchdog timing', () => {
    expect(src).toMatch(/from '\.\/gateway-watchdog'/);
  });

  it('records the time of every inbound frame', () => {
    expect(src).toMatch(/ws\.on\('message', async \(b\) => \{\s*lastWireAt = Date\.now\(\);/);
  });

  it('closes the socket after 90 seconds of silence, checked on the health-poll cadence', () => {
    expect(src).toMatch(/wireSilenceDisconnect\(\{ lastWireAt, now: Date\.now\(\) \}\)/);
    expect(src).toMatch(/GATEWAY_WATCHDOG\.healthPollMs/);
  });

  it('clears the silence check when the socket ends', () => {
    expect(src).toMatch(/if \(silence\) clearInterval\(silence\);/);
  });
});
