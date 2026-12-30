// Spec file 03 row 062: CRM sync source and ignored reference bounds. Pure zod schemas.
import { z } from 'zod';

export const SYNC_SOURCE_SCHEMA = z.object({
  id: z.string().length(32),
  kind: z.string().min(1),
  testMode: z.union([z.literal(0), z.literal(1)]),
  accountLabel: z.string().max(200),
  maskedKeyHint: z.string().max(8).optional(),
  state: z.enum(['syncing', 'ok', 'error']),
  errorCode: z.enum(['invalid-key', 'permission', 'rate-limited']).nullable(),
  syncedAt: z.number().int().optional(),
  connectedAt: z.number().int().optional(),
  skippedCounts: z.record(z.string(), z.number().int().min(0)).optional(),
});

export const IGNORED_REF_SCHEMA = z.object({
  sourceRef: z.string().min(1),
});
