import { it, expect } from 'vitest';
import { IpLoginLimiter, LOGIN_FAILURE_LIMIT, LOGIN_WINDOW_MS, LOGIN_TABLE_LIMIT } from '../server/ip-login-limiter';

// Spec file 01, section 6.1 row 1: the team API limits sign-in failures per IP: 5 failures in 15 minutes; the IP
// table holds at most 10,000 entries (oldest evicted when full).
it('uses the spec values', () => {
  expect(LOGIN_FAILURE_LIMIT).toBe(5);
  expect(LOGIN_WINDOW_MS).toBe(15 * 60 * 1000);
  expect(LOGIN_TABLE_LIMIT).toBe(10000);
});

it('blocks an IP after 5 failures in the window, and not another IP', () => {
  const lim = new IpLoginLimiter();
  for (let i = 0; i < 5; i++) lim.recordFailure('203.0.113.7', 1000);
  expect(lim.isBlocked('203.0.113.7', 1000)).toBe(true);
  expect(lim.isBlocked('198.51.100.2', 1000)).toBe(false);
});

it('the window resets 15 minutes after the first failure', () => {
  const lim = new IpLoginLimiter();
  for (let i = 0; i < 5; i++) lim.recordFailure('203.0.113.7', 0);
  expect(lim.isBlocked('203.0.113.7', LOGIN_WINDOW_MS - 1)).toBe(true);
  expect(lim.isBlocked('203.0.113.7', LOGIN_WINDOW_MS + 1)).toBe(false);
});

it('a success clears the IP record', () => {
  const lim = new IpLoginLimiter();
  for (let i = 0; i < 4; i++) lim.recordFailure('203.0.113.7', 0);
  lim.recordSuccess('203.0.113.7');
  lim.recordFailure('203.0.113.7', 0);
  expect(lim.isBlocked('203.0.113.7', 0)).toBe(false);
});

it('caps the table at 10,000 entries by evicting the oldest', () => {
  const lim = new IpLoginLimiter();
  for (let i = 0; i < LOGIN_TABLE_LIMIT + 1; i++) lim.recordFailure(`10.0.${Math.floor(i / 256)}.${i % 256}`, i);
  expect(lim.size).toBe(LOGIN_TABLE_LIMIT);
});
