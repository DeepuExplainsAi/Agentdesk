import { it, expect } from 'vitest';
import { classifyPathAccess } from '../server/lost-handle';

// Spec file 04 (AUD-04-025-B): transiently inaccessible database paths (a sleeping network volume, or an
// external lock conflict) are told apart from a path that is really gone or refused.
const fsError = (code: string) => Object.assign(new Error(code), { code });

it('a sleeping or unreachable network volume is transiently inaccessible', () => {
  for (const code of ['ETIMEDOUT', 'EHOSTUNREACH', 'EHOSTDOWN', 'ENETDOWN', 'ENETUNREACH']) {
    expect(classifyPathAccess(fsError(code))).toBe('transient');
  }
});

it('an external lock conflict is transiently inaccessible', () => {
  expect(classifyPathAccess(fsError('EBUSY'))).toBe('transient');
  expect(classifyPathAccess(fsError('EAGAIN'))).toBe('transient');
  expect(classifyPathAccess(Object.assign(new Error('locked'), { code: 'ERR_SQLITE_ERROR', errcode: 5 }))).toBe('transient');
});

it('a missing or refused path is not transient', () => {
  expect(classifyPathAccess(fsError('ENOENT'))).toBe('permanent');
  expect(classifyPathAccess(fsError('EACCES'))).toBe('permanent');
  expect(classifyPathAccess(new Error('something else'))).toBe('permanent');
});
