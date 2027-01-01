import { it, expect } from 'vitest';
import { secureFormProblem } from '../server/secure-input';

// Spec file 01, section 7 (Vault Injection Rules, row 21), checks (2) and (3):
// (2) the password field must sit in the top-level frame; (3) its form must not submit with GET (fields in the query string).
it('allows a top-level form that submits with POST', () => {
  expect(secureFormProblem({ inTopFrame: true, method: 'post' })).toBeNull();
});

it('allows a password field that is not inside a form (no submission to inspect)', () => {
  expect(secureFormProblem({ inTopFrame: true, method: '' })).toBeNull();
});

it('refuses a password field inside a subframe', () => {
  expect(secureFormProblem({ inTopFrame: false, method: 'post' })).toMatch(/top-level/);
});

it('refuses a GET form in any letter case', () => {
  expect(secureFormProblem({ inTopFrame: true, method: 'get' })).toMatch(/GET/);
  expect(secureFormProblem({ inTopFrame: true, method: 'GET' })).toMatch(/GET/);
});
