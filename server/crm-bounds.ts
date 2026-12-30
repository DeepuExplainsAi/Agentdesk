// Spec file 03 row 060: CRM customer and tag field bounds. Pure zod schemas.
import { z } from 'zod';

const PAYMENT_METHODS = ['Card Processor', 'Bank Transfer', 'Crypto', 'Digital Wallet', 'Cash'] as const;
const external = z.string().max(500);

export const CUSTOMER_SCHEMA = z.object({
  id: z.string().length(32),
  name: z.string().min(1).max(200),
  revision: z.number().int().min(1),
  currency: z.string().regex(/^[A-Z]{3}$/),
  paymentMethod: z.enum(PAYMENT_METHODS).nullable(),
  contactName: external.optional(),
  contactEmail: external.optional(),
  phone: external.optional(),
  billingEmail: external.optional(),
  domain: external.optional(),
  taxId: external.optional(),
  address: external.optional(),
  paymentProcessorCustomerId: external.optional(),
  notes: z.string().max(4000).optional(),
});

export const TAG_SCHEMA = z.object({
  id: z.string().length(32),
  label: z.string().min(1).max(40),
});
