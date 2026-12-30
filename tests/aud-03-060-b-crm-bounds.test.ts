import { describe, it, expect } from 'vitest';
import { CUSTOMER_SCHEMA, TAG_SCHEMA } from '../server/crm-bounds';

// Spec file 03 row 060: customer name 1..200; payment method enum or null; currency a 3-letter uppercase code;
// external text fields <= 500; notes <= 4,000; revision >= 1; tag label 1..40 characters.
const ID32 = 'a'.repeat(32);
const customer = { id: ID32, name: 'Acme', revision: 1, currency: 'USD', paymentMethod: null, notes: '' };

describe('AUD-03-060-B CRM bounds', () => {
  it('accepts a valid customer', () => {
    expect(CUSTOMER_SCHEMA.safeParse(customer).success).toBe(true);
  });

  it('bounds the customer name to 1 through 200 characters', () => {
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, name: '' }).success).toBe(false);
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, name: 'x'.repeat(200) }).success).toBe(true);
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, name: 'x'.repeat(201) }).success).toBe(false);
  });

  it('accepts only the listed payment methods or null', () => {
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, paymentMethod: 'Crypto' }).success).toBe(true);
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, paymentMethod: 'Barter' }).success).toBe(false);
  });

  it('requires a 3-letter uppercase currency code', () => {
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, currency: 'usd' }).success).toBe(false);
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, currency: 'USDX' }).success).toBe(false);
  });

  it('keeps the revision at 1 or more and notes at 4,000 characters or fewer', () => {
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, revision: 0 }).success).toBe(false);
    expect(CUSTOMER_SCHEMA.safeParse({ ...customer, notes: 'n'.repeat(4001) }).success).toBe(false);
  });

  it('bounds tag labels to 1 through 40 characters', () => {
    expect(TAG_SCHEMA.safeParse({ id: ID32, label: 'vip' }).success).toBe(true);
    expect(TAG_SCHEMA.safeParse({ id: ID32, label: '' }).success).toBe(false);
    expect(TAG_SCHEMA.safeParse({ id: ID32, label: 'x'.repeat(41) }).success).toBe(false);
  });
});
