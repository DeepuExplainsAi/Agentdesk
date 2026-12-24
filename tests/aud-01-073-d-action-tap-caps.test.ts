import { it, expect } from 'vitest';
import { ACTION_TAP_LIMITS, checkActionTapBody } from '../server/action-tap';

// Spec file 01 row 14: the desktop automation action tap forwards at most 1 MiB of request and 32 MiB of response.
const MIB = 1024 * 1024;

it('declares the request and response caps', () => {
  expect(ACTION_TAP_LIMITS).toEqual({ requestBytes: MIB, responseBytes: 32 * MIB });
});

it('admits a request of exactly 1 MiB and refuses one byte more', () => {
  expect(checkActionTapBody('request', MIB).ok).toBe(true);
  expect(checkActionTapBody('request', MIB + 1).ok).toBe(false);
});

it('admits a response of exactly 32 MiB and refuses one byte more', () => {
  expect(checkActionTapBody('response', 32 * MIB).ok).toBe(true);
  expect(checkActionTapBody('response', 32 * MIB + 1).ok).toBe(false);
});
